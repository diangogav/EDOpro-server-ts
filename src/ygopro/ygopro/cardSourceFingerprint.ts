import { createHash, type Hash } from "node:crypto";
import * as fs from "node:fs";
import { searchYGOProResource } from "koishipro-core.js";

const updateSized = (hash: Hash, payload: Uint8Array): void => {
	const sizePrefix = Buffer.allocUnsafe(4);
	sizePrefix.writeUInt32BE(payload.length >>> 0, 0);
	hash.update(sizePrefix);
	hash.update(payload);
};

const updateEntry = (hash: Hash, label: string, body: Uint8Array): void => {
	updateSized(hash, Buffer.from(label, "utf8"));
	updateSized(hash, body);
};

/**
 * A digest of everything a card load reads: every `.cdb` the search finds, in
 * search order, and the ocgcore wasm when there is one. It is computed on the
 * calling thread without opening any database, so the periodic reload can tell
 * that nothing changed before it starts a card-load worker, which compiles
 * WebAssembly every time it runs.
 */
export async function cardSourceFingerprint(
	paths: readonly string[],
	ocgcoreWasmPath?: string,
): Promise<Buffer> {
	const hash = createHash("sha512");
	for await (const file of searchYGOProResource(...paths)) {
		if (!file.path.endsWith(".cdb")) {
			continue;
		}
		updateEntry(hash, file.path, await file.read());
	}
	if (ocgcoreWasmPath) {
		try {
			updateEntry(hash, ocgcoreWasmPath, await fs.promises.readFile(ocgcoreWasmPath));
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
				throw error;
			}
		}
	}
	return hash.digest();
}
