import {
	CardReader,
	createOcgcoreWrapper,
	DirScriptReaderEx,
	OcgcoreDuel,
	OcgcoreWrapper,
} from "koishipro-core.js";
import YGOProDeck from "ygopro-deck-encode";
import {
	CardQuery,
	OcgcoreCommonConstants,
	OcgcoreScriptConstants,
	YGOProMsgResponseBase,
	YGOProMsgRetry,
} from "ygopro-msg-encode";
import { YGOProYrp } from "ygopro-yrp-encode";

import { ReplayEngine } from "../domain/ReplayEngine";
import { ReplayGame, ReplayStep, Table, TableCard, TableSide } from "../domain/ReplayGame";

/** What the engine needs from the server's resources to boot a duel like a room does. */
export interface ReplayResources {
	getOcgcoreWasmBinary(): Promise<Buffer | undefined>;
	getPoolScriptPaths(pool: string): string[];
	getPoolCardReader(pool: string): Promise<CardReader>;
	/** Scripts every duel preloads after the base ones (`YGOPRO_EXTRA_SCRIPTS`). */
	extraScriptPaths: string[];
}

const BASE_SCRIPTS = ["./script/patches/entry.lua", "./script/special.lua", "./script/init.lua"];
const QUERY_FLAGS = OcgcoreCommonConstants.QUERY_CODE | OcgcoreCommonConstants.QUERY_POSITION;
const {
	LOCATION_DECK,
	LOCATION_EXTRA,
	LOCATION_HAND,
	LOCATION_MZONE,
	LOCATION_SZONE,
	LOCATION_GRAVE,
	LOCATION_REMOVED,
} = OcgcoreScriptConstants;

function toTableCard(card: CardQuery): TableCard {
	return { code: card.code ?? 0, position: card.position ?? 0, sequence: card.sequence ?? 0 };
}

/** Boots and steps `.yrp` files on the WASM core the YGOPro flow uses. */
export class KoishiReplayEngine implements ReplayEngine {
	private readonly wrappers = new Map<string, Promise<OcgcoreWrapper>>();

	public constructor(private readonly resources: ReplayResources) {}

	public async open(yrpBytes: Uint8Array, pool: string): Promise<ReplayGame> {
		const yrp = new YGOProYrp().fromYrp(yrpBytes);
		const wrapper = await this.wrapperFor(pool);
		const extraScripts = [...BASE_SCRIPTS, ...this.resources.extraScriptPaths];
		const players = yrp.isTag
			? [yrp.hostName, yrp.tagHostName ?? "", yrp.tagClientName ?? "", yrp.clientName]
			: [yrp.hostName, yrp.clientName];

		return {
			isTag: yrp.isTag,
			players,
			startedAt: new Date((yrp.header?.hash ?? 0) * 1000),
			steps: () => this.play(wrapper, yrp, players, extraScripts),
		};
	}

	private wrapperFor(pool: string): Promise<OcgcoreWrapper> {
		let wrapper = this.wrappers.get(pool);
		if (!wrapper) {
			wrapper = (async () => {
				const wasmBinary = await this.resources.getOcgcoreWasmBinary();
				const created = await createOcgcoreWrapper(wasmBinary ? { wasmBinary } : undefined);
				created.setScriptReader(
					await DirScriptReaderEx(...this.resources.getPoolScriptPaths(pool)),
				);
				created.setCardReader(await this.resources.getPoolCardReader(pool));

				return created;
			})();
			this.wrappers.set(pool, wrapper);
		}

		return wrapper;
	}

	private *play(
		wrapper: OcgcoreWrapper,
		yrp: YGOProYrp,
		players: string[],
		extraScripts: string[],
	): Generator<ReplayStep> {
		if (yrp.isTag) {
			return;
		}
		const duel = this.boot(wrapper, yrp, players, extraScripts);
		const responses = yrp.responses.slice();
		let reason: "duel-ended" | "responses-exhausted" | "retry" = "duel-ended";
		try {
			for (const result of duel.advance(() => responses.shift())) {
				const { message } = result;
				if (!message) {
					continue;
				}
				if (message instanceof YGOProMsgRetry) {
					reason = "retry";
					break;
				}
				if (message instanceof YGOProMsgResponseBase) {
					const response = responses[0];
					if (!response) {
						reason = "responses-exhausted";
						break;
					}
					yield { kind: "prompt", message, raw: result.raw, response, table: this.table(duel) };
					continue;
				}
				yield { kind: "message", message };
			}
			yield { kind: "end", reason, responsesLeft: responses.length };
		} finally {
			duel.endDuel();
		}
	}

	/** Same order and options as `OcgcoreWorker.init`, with the decks the replay carries. */
	private boot(
		wrapper: OcgcoreWrapper,
		yrp: YGOProYrp,
		players: string[],
		extraScripts: string[],
	): OcgcoreDuel {
		const seed = yrp.header?.seedSequence ?? [];
		const duel =
			seed.length > 0 ? wrapper.createDuelV2(seed) : wrapper.createDuel(yrp.header?.seed ?? 0);
		duel.loadRegistry({
			duel_mode: "single",
			start_lp: String(yrp.startLp),
			start_hand: String(yrp.startHand),
			draw_count: String(yrp.drawCount),
			player_type_0: "0",
			player_type_1: "1",
			...Object.fromEntries(players.map((name, index) => [`player_name_${index}`, name])),
		});
		for (const player of [0, 1]) {
			duel.setPlayerInfo({
				player,
				lp: yrp.startLp,
				startHand: yrp.startHand,
				drawCount: yrp.drawCount,
			});
		}
		for (const path of extraScripts) {
			duel.preloadScript(path);
		}
		// The replay stores each deck already reversed, the order the core expects.
		const decks = [yrp.hostDeck, yrp.clientDeck];
		decks.forEach((deck: YGOProDeck | null, player) => {
			for (const code of deck?.main ?? []) {
				duel.newCard({
					code,
					owner: player,
					player,
					location: LOCATION_DECK,
					sequence: 0,
					position: OcgcoreCommonConstants.POS_FACEDOWN_DEFENSE,
				});
			}
			for (const code of deck?.extra ?? []) {
				duel.newCard({
					code,
					owner: player,
					player,
					location: LOCATION_EXTRA,
					sequence: 0,
					position: OcgcoreCommonConstants.POS_FACEDOWN_DEFENSE,
				});
			}
		});
		duel.startDuel(yrp.opt >>> 0);

		return duel;
	}

	private table(duel: OcgcoreDuel): Table {
		const cards = (player: number, location: number) =>
			duel.queryFieldCard({ player, location, queryFlag: QUERY_FLAGS, useCache: 0 }).cards;
		const list = (player: number, location: number) =>
			cards(player, location)
				.filter((card) => !card.empty)
				.map(toTableCard);
		const zone = (player: number, location: number) =>
			cards(player, location).map((card) => (card.empty ? null : toTableCard(card)));
		const { field } = duel.queryFieldInfo();
		const side = (player: number): TableSide => ({
			lp: field.players[player].lp,
			hand: list(player, LOCATION_HAND),
			monsters: zone(player, LOCATION_MZONE),
			spells: zone(player, LOCATION_SZONE),
			graveyard: list(player, LOCATION_GRAVE),
			banished: list(player, LOCATION_REMOVED),
			deckCount: field.players[player].deckCount,
			extraCount: field.players[player].extraCount,
		});

		return {
			players: [side(0), side(1)],
			chain: field.chains.map((link) => ({
				code: link.code,
				controller: link.chainCardController,
			})),
		};
	}
}
