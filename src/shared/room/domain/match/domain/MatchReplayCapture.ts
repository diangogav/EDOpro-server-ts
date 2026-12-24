/** One game of a finished match as its replay file, in play order. */
export type MatchReplayGameCapture = {
	/** The `.yrp` file (seed, decks and every response); null when it could not be built. */
	yrp: Uint8Array | null;
	winPosition: number | null;
	winReason: number | null;
	startedAt: Date;
	endedAt: Date | null;
};

/** A seat of the match when it ended. `userId` is null for a guest, a PIN seat or a bot. */
export type MatchReplaySeat = {
	userId: string | null;
	team: number;
	position: number;
	isBot: boolean;
};

/** The replays a finished match sent to its players, for subscribers that keep them. */
export type MatchReplayCapture = {
	games: MatchReplayGameCapture[];
	/** The gzipped `.evrp` envelope (every game message); null when it could not be built. */
	evrp: Buffer | null;
	seats: MatchReplaySeat[];
};
