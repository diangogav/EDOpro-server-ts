/** A seat of an archived match, with the result of its team. */
export type ArchivedSeat = {
	userId: string | null;
	team: number;
	position: number;
	isBot: boolean;
	winner: boolean;
};

/** A game of an archived match, in play order. */
export type ArchivedGame = {
	winPosition: number;
	winReason: number;
	startedAt: string;
	endedAt: string | null;
};

/** The row written for a match once its files are in the bucket. */
export type ArchivedMatch = {
	matchId: string;
	roomId: string;
	banListName: string;
	ranked: boolean;
	bestOf: number;
	hasBot: boolean;
	players: ArchivedSeat[];
	games: ArchivedGame[];
	yrpKeys: string[];
	evrpKey: string | null;
	totalBytes: number;
};
