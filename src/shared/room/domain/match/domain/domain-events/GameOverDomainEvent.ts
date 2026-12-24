import { PlayerMatchSummary } from "src/shared/player/domain/Player";
import { MatchReplayCapture } from "@shared/room/domain/match/domain/MatchReplayCapture";

export type GameOverData = {
	/** Room the match was played in. 4-digit id: unique enough to correlate logs, not to key storage. */
	roomId: number;
	/** Stable uuid of the match, assigned when the match is created. */
	matchId: string;
	/** duelIds of every game of the match, in the order they were played. */
	duelIds: string[];
	bestOf: number;
	date: Date;
	players: PlayerMatchSummary[];
	banListHash: number;
	banListName: string;
	ranked: boolean;
	/** Set only for a room built from a reservation: the outcome is recorded under it. */
	reservationId?: string;
	/** Reserved rooms only: each game's win reason, in `duelIds` order. */
	duelWinReasons?: string[];
	/** Set only when a match ends normally on the YGOPro engine: the replays sent to its players. */
	replay?: MatchReplayCapture;
};

export class GameOverDomainEvent {
	static readonly DOMAIN_EVENT = "GAME_OVER";
	readonly data: GameOverData;

	constructor(data: GameOverData) {
		this.data = data;
	}
}
