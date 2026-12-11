import type { CardReaderFn } from "koishipro-core.js";
import { searchYGOProResource } from "koishipro-core.js";
import { YGOProLFList } from "ygopro-lflist-encode";
import path from "node:path";
import { runInWorker } from "yuzuthread";
import BetterLock from "better-lock";
import { CardStorage } from "./card-storage";
import { CardLoadWorker } from "./card-load-worker";
import { cardSourceFingerprint } from "./cardSourceFingerprint";
import { Logger } from "src/shared/logger/domain/Logger";
import LoggerFactory from "src/shared/logger/infrastructure/LoggerFactory";
import { config } from "src/config";
import { resolvePools } from "./ResourcePoolResolver";
import {
	DEFAULT_POOL,
	EXTENDED_POOL,
	extendedSearchOrder,
	lflistScanPaths,
	selectPoolPaths,
} from "./PoolSelection";
import { resolveForkCorePath } from "./ocgcoreFork";

const CARD_STORAGE_RELOAD_INTERVAL_MS = 10 * 60 * 1000;

let _sharedInstance: YGOProResourceLoader | null = null;

export class YGOProResourceLoader {
	private readonly logger: Logger;
	private forkCorePath: string | undefined;
	private forkCoreResolved = false;

	constructor() {
		this.logger = LoggerFactory.getLogger();
		this.registerReloadTimer();
	}

	static getShared(): YGOProResourceLoader {
		if (!_sharedInstance) {
			throw new Error("YGOProResourceLoader not initialized. Call initShared() in index.ts first.");
		}
		return _sharedInstance;
	}

	static async start(): Promise<void> {
		const loader = YGOProResourceLoader.get();
		await loader.loadYGOProCdbs();
	}

	static get(): YGOProResourceLoader {
		if (_sharedInstance) {
			return _sharedInstance;
		}
		_sharedInstance = new YGOProResourceLoader();
		return _sharedInstance;
	}

	static get isInitialized(): boolean {
		return _sharedInstance !== null;
	}

	private readonly resolvedPools = resolvePools({
		manifestPath: config.resources.manifestPath,
		resourcesDir: config.resources.dir,
		logger: LoggerFactory.getLogger(),
	});

	ygoproPaths = this.resolvedPools.standard;

	extraFolderPaths = (() => {
		const { standard, extended } = this.resolvedPools;
		// extraFolderPaths = extensions delta only (extended minus standard)
		return extended.slice(standard.length);
	})();

	extraScriptPaths = config.resources.ygopro.extraScripts;

	private loadingLock = new BetterLock();

	// standard/extended keep their own fields below: the resource-version
	// endpoint reports them and the reload timer refreshes them.
	private readonly namedPoolStorages = new Map<string, CardStorage>();
	// Kept beside the storages so the periodic refresh can tell whether a named
	// pool's databases changed on disk.
	private readonly namedPoolSha512 = new Map<string, Buffer>();
	// What each storage was built from, by label, so a reload can skip the
	// card-load worker when nothing it reads has changed.
	private readonly sourceFingerprints = new Map<string, Buffer>();
	private readonly namedPoolLoading = new Map<string, Promise<CardStorage>>();

	private standardLoadingPromise?: Promise<CardStorage>;
	private standardCardStorage?: CardStorage;
	private standardSha512?: Buffer;

	private extendedLoadingPromise?: Promise<CardStorage>;
	private extendedCardStorage?: CardStorage;
	private extendedSha512?: Buffer;

	private reloadTimerRegistered = false;

	// Hex of the SHA-512 over the loaded standard/extended card pools, or null before a
	// pool has been loaded. Read by the resource-version endpoint to report what the
	// server has loaded so clients can detect drift.
	get standardSha512Hex(): string | null {
		return this.standardSha512?.toString("hex") ?? null;
	}

	get extendedSha512Hex(): string | null {
		return this.extendedSha512?.toString("hex") ?? null;
	}

	get hasExtraFolderPaths(): boolean {
		return this.extraFolderPaths.length > 0;
	}

	async getCardStorage() {
		return this.getStandardCardStorage();
	}

	async getStandardCardStorage(): Promise<CardStorage> {
		if (this.standardCardStorage) {
			return this.standardCardStorage;
		}
		if (this.standardLoadingPromise) {
			return this.standardLoadingPromise;
		}
		return this.loadStandardCdbs();
	}

	async getExtendedCardStorage(): Promise<CardStorage> {
		if (!this.hasExtraFolderPaths) {
			return this.getStandardCardStorage();
		}
		if (this.extendedCardStorage) {
			return this.extendedCardStorage;
		}
		if (this.extendedLoadingPromise) {
			return this.extendedLoadingPromise;
		}
		return this.loadExtendedCdbs();
	}

	async getCardReader(): Promise<CardReaderFn> {
		const storage = await this.getStandardCardStorage();
		return storage.toCardReader();
	}

	async getExtendedCardReader(): Promise<CardReaderFn> {
		const storage = await this.getExtendedCardStorage();
		return storage.toCardReader();
	}

	/** Ordered script search paths for a pool. */
	getPoolScriptPaths(pool: string): string[] {
		return selectPoolPaths(this.resolvedPools, pool, this.logger).scripts;
	}

	/** standard/extended delegate to their own cached loaders. */
	async getPoolCardStorage(pool: string): Promise<CardStorage> {
		if (pool === DEFAULT_POOL) {
			return this.getStandardCardStorage();
		}
		if (pool === EXTENDED_POOL) {
			return this.getExtendedCardStorage();
		}

		const cached = this.namedPoolStorages.get(pool);
		if (cached) {
			return cached;
		}
		const inFlight = this.namedPoolLoading.get(pool);
		if (inFlight) {
			return inFlight;
		}
		return this.loadNamedPoolCdbs(pool);
	}

	async getPoolCardReader(pool: string): Promise<CardReaderFn> {
		const storage = await this.getPoolCardStorage(pool);
		return storage.toCardReader();
	}

	private async loadNamedPoolCdbs(pool: string): Promise<CardStorage> {
		const { cards } = selectPoolPaths(this.resolvedPools, pool, this.logger);

		const loading = this.loadingLock.acquire(async () => {
			const { cardStorage, sha512 } = await this.loadCardStorageFromPaths(cards, pool);
			this.namedPoolStorages.set(pool, cardStorage);
			this.namedPoolSha512.set(pool, sha512);
			return cardStorage;
		});
		this.namedPoolLoading.set(pool, loading);
		try {
			return await loading;
		} finally {
			if (this.namedPoolLoading.get(pool) === loading) {
				this.namedPoolLoading.delete(pool);
			}
		}
	}

	async getOcgcoreWasmBinary() {
		const storage = await this.getStandardCardStorage();
		return storage.ocgcoreWasmBinary;
	}

	async loadYGOProCdbs() {
		await this.loadStandardCdbs();
		if (this.hasExtraFolderPaths) {
			await this.loadExtendedCdbs();
		}
	}

	private async loadStandardCdbs(): Promise<CardStorage> {
		if (this.standardLoadingPromise) {
			return this.standardLoadingPromise;
		}
		const loading = this.loadingLock.acquire(async () => {
			const { cardStorage, sha512 } = await this.loadCardStorageFromPaths(
				this.ygoproPaths,
				"standard",
			);
			this.standardCardStorage = cardStorage;
			this.standardSha512 = sha512;
			return cardStorage;
		});
		this.standardLoadingPromise = loading;
		try {
			return await loading;
		} finally {
			if (this.standardLoadingPromise === loading) {
				this.standardLoadingPromise = undefined;
			}
		}
	}

	private async loadExtendedCdbs(): Promise<CardStorage> {
		if (this.extendedLoadingPromise) {
			return this.extendedLoadingPromise;
		}
		const loading = this.loadingLock.acquire(async () => {
			const allPaths = extendedSearchOrder(this.resolvedPools);
			const { cardStorage, sha512 } = await this.loadCardStorageFromPaths(allPaths, "extended");
			this.extendedCardStorage = cardStorage;
			this.extendedSha512 = sha512;
			return cardStorage;
		});
		this.extendedLoadingPromise = loading;
		try {
			return await loading;
		} finally {
			if (this.extendedLoadingPromise === loading) {
				this.extendedLoadingPromise = undefined;
			}
		}
	}

	private registerReloadTimer() {
		if (this.reloadTimerRegistered) {
			return;
		}
		this.reloadTimerRegistered = true;
		setInterval(() => {
			this.reloadIfChanged().catch((error) => {
				this.logger.error("Failed reloading card storage by periodic refresh");
				this.logger.error(error);
			});
		}, CARD_STORAGE_RELOAD_INTERVAL_MS);
	}

	private async reloadIfChanged() {
		await this.reloadStorageIfChanged(
			this.ygoproPaths,
			"standard",
			this.standardCardStorage,
			this.standardSha512,
			(storage, sha512) => {
				this.standardCardStorage = storage;
				this.standardSha512 = sha512;
			},
		);

		if (this.hasExtraFolderPaths) {
			const allPaths = extendedSearchOrder(this.resolvedPools);
			await this.reloadStorageIfChanged(
				allPaths,
				"extended",
				this.extendedCardStorage,
				this.extendedSha512,
				(storage, sha512) => {
					this.extendedCardStorage = storage;
					this.extendedSha512 = sha512;
				},
			);
		}

		// Only pools somebody already requested are refreshed; the rest stay unloaded.
		for (const pool of [...this.namedPoolStorages.keys()]) {
			await this.reloadStorageIfChanged(
				selectPoolPaths(this.resolvedPools, pool, this.logger).cards,
				pool,
				this.namedPoolStorages.get(pool),
				this.namedPoolSha512.get(pool),
				(storage, sha512) => {
					this.namedPoolStorages.set(pool, storage);
					this.namedPoolSha512.set(pool, sha512);
				},
			);
		}
	}

	private async reloadStorageIfChanged(
		paths: string[],
		label: string,
		currentStorage: CardStorage | undefined,
		currentSha512: Buffer | undefined,
		setter: (storage: CardStorage, sha512: Buffer) => void,
	) {
		if (!currentStorage) {
			return;
		}
		await this.loadingLock.acquire(async () => {
			// Every worker run compiles WebAssembly and V8 has aborted the whole
			// process doing that; most reloads find nothing new, so check first.
			const fingerprint = await cardSourceFingerprint(paths, this.resolvedForkCorePath());
			if (this.sourceFingerprints.get(label)?.equals(fingerprint)) {
				this.logger.debug(`Card sources (${label}) unchanged, skipping reload`);
				return;
			}
			const { cardStorage, sha512 } = await this.loadCardStorageFromPaths(
				paths,
				label,
				fingerprint,
			);
			if (currentSha512?.equals(sha512)) {
				this.logger.debug(`Card storage (${label}) hash unchanged, keeping current data`);
				return;
			}
			setter(cardStorage, sha512);
			this.logger.info(`Card storage (${label}) hash changed, replaced current data`);
		});
	}

	// Resolve the fork-vs-stock core path once (logged once); the card-load worker
	// still re-reads the binary on each (re)load to pick up a refreshed fork.
	private resolvedForkCorePath(): string | undefined {
		if (!this.forkCoreResolved) {
			this.forkCorePath = resolveForkCorePath(this.logger);
			this.forkCoreResolved = true;
		}
		return this.forkCorePath;
	}

	private async loadCardStorageFromPaths(
		paths: string[],
		label: string,
		knownFingerprint?: Buffer,
	) {
		const ocgcoreWasmPath = this.resolvedForkCorePath();
		const fingerprint = knownFingerprint ?? (await cardSourceFingerprint(paths, ocgcoreWasmPath));
		const { cardStorage, dbCount, failedFiles, sha512 } = await runInWorker(
			CardLoadWorker,
			(worker) => worker.load(),
			paths,
			ocgcoreWasmPath,
		);

		this.sourceFingerprints.set(label, fingerprint);
		for (const failedFile of failedFiles) {
			this.logger.error(`Failed to read ${failedFile}`);
		}
		this.logger.info(
			`Merged ${label} database from ${dbCount} databases with ${cardStorage.size} cards`,
		);
		return {
			cardStorage,
			sha512,
		};
	}

	async *getLFLists() {
		for await (const file of searchYGOProResource(...lflistScanPaths(this.resolvedPools))) {
			const filename = path.basename(file.path);
			if (filename !== "lflist.conf") {
				continue;
			}
			const buf = await file.read();
			const text = Buffer.from(buf).toString("utf-8");
			const lflist = new YGOProLFList().fromText(text);
			const alias = this.deriveFormatAlias(file.path);

			if (alias && lflist.items.length > 1) {
				this.logger.warn(
					`YGOProResourceLoader.getLFLists: "${file.path}" holds ${lflist.items.length} lflist entries under a formats/<alias>/ directory — an alias identifies exactly one list, so "${alias}" is assigned to the first entry only.`,
				);
			}

			let itemIndex = 0;
			for (const item of lflist.items) {
				yield { item, text, alias: itemIndex === 0 ? alias : undefined };
				itemIndex++;
			}
		}
	}

	/**
	 * A banlist alias identifies exactly one list, so it is derived only from
	 * paths shaped as formats/<alias>/lflist.conf. Lists outside a formats/
	 * directory (e.g. the base pool) get no alias.
	 */
	private deriveFormatAlias(filePath: string): string | undefined {
		const normalizedPath = filePath.split(path.sep).join("/");
		const match = normalizedPath.match(/\/formats\/([^/]+)\/lflist\.conf$/);
		return match?.[1]?.toLowerCase();
	}

	async logLFLists(): Promise<void> {
		this.logger.info("Loading Forbidden/Limited Lists...");
		let index = 0;
		for await (const { item: lflist } of this.getLFLists()) {
			this.logger.info(`  [${index}] ${lflist.name || "Unnamed"} ${lflist.getHash()}`);
			index++;
		}
		if (index === 0) {
			this.logger.error("No lflist.conf found in ygoproPaths");
		} else {
			this.logger.info(`Total LFLists loaded: ${index}`);
		}
	}
}
