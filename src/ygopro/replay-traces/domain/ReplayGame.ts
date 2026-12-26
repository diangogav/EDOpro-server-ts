import { YGOProMsgBase, YGOProMsgResponseBase } from "ygopro-msg-encode";

/** A card as the core sees it: every code is known, hidden or not. */
export interface TableCard {
	code: number;
	position: number;
	sequence: number;
}

export interface TableSide {
	lp: number;
	hand: TableCard[];
	/** One entry per zone, `null` when the zone is empty. */
	monsters: Array<TableCard | null>;
	spells: Array<TableCard | null>;
	graveyard: TableCard[];
	banished: TableCard[];
	deckCount: number;
	extraCount: number;
}

/** The whole table at one moment of the replay, indexed by duel player. */
export interface Table {
	players: [TableSide, TableSide];
	chain: Array<{ code: number; controller: number }>;
}

export type ReplayEndReason = "duel-ended" | "responses-exhausted" | "retry";

export type ReplayStep =
	| { kind: "message"; message: YGOProMsgBase }
	| {
			kind: "prompt";
			message: YGOProMsgResponseBase;
			/** The message as the core wrote it, identifier byte included. */
			raw: Uint8Array;
			/** The recorded answer the replay gives to this prompt. */
			response: Uint8Array;
			table: Table;
	  }
	| { kind: "end"; reason: ReplayEndReason; responsesLeft: number };

/** One game of a `.yrp`, ready to be stepped through. */
export interface ReplayGame {
	isTag: boolean;
	/** Player names by duel player (0 goes first). */
	players: string[];
	startedAt: Date;
	steps(): Iterable<ReplayStep>;
}
