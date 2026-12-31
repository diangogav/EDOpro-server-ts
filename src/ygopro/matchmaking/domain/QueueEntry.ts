/**
 * Matchmaking queue tunables. Mirrors the values in the shared contract
 * (evolution-card-game/docs/architecture/matchmaking-contract.md):
 *  - the client short-polls status every ~2s; that poll doubles as the heartbeat.
 *  - a ticket that misses the poll window is dropped (TTL).
 *  - a ticket that carries a bot-fallback delay and found no human match within
 *    that delay gets a bot game; a ticket without one keeps waiting for a human.
 *    The client chooses the delay; the server clamps it to
 *    [BOT_FALLBACK_MIN_MS, BOT_FALLBACK_MAX_MS].
 */
export const QUEUE_TTL_MS = 8_000;
export const BOT_FALLBACK_MIN_MS = 30_000;
export const BOT_FALLBACK_MAX_MS = 1_200_000;
export const CLEANUP_INTERVAL_MS = 2_000;
/**
 * Grace window a matched entry is retained after pairing. Within it, a client
 * that re-polls still gets its `matched` result (idempotency); once it elapses
 * the sweep drops the entry and frees the user so they can queue again — even if
 * the client never polled the final result. This only reaps the QUEUE bookkeeping;
 * the created room is owned/reaped separately by MatchmakingRoomReaper.
 */
export const MATCHED_GRACE_MS = 30_000;
/**
 * How long a proposed human match waits for every opted-in participant to
 * accept. Unanswered participants then leave the queue and the others return
 * to the pool with their original enqueue time.
 */
export const MATCH_ACCEPT_TIMEOUT_MS = 20_000;

/** Clamps a client-requested bot-fallback delay into the supported range. */
export function clampBotFallbackDelay(requestedMs: number): number {
	return Math.min(BOT_FALLBACK_MAX_MS, Math.max(BOT_FALLBACK_MIN_MS, requestedMs));
}

/** All accepted matchmaking formats. Used as the single source of truth for the
 * Zod enum, type derivation, and per-format record maps. */
export const MATCHMAKING_FORMATS = ["tcg", "jtp", "edison", "genesys", "goat"] as const;
export const SUPPORTED_QUEUE = "ranked" as const;

/** All accepted matchmaking modes. This domain module is the single source of
 * truth for `MatchmakingMode`; other bounded contexts re-export from here
 * instead of redeclaring it. */
export const MATCHMAKING_MODES = ["ranked"] as const;

export type MatchmakingFormat = (typeof MATCHMAKING_FORMATS)[number];
export type MatchmakingMode = (typeof MATCHMAKING_MODES)[number];

export type OpponentType = "human" | "bot";

/**
 * A ticket's lifecycle state. `searching` entries are candidates for pairing
 * and bot fallback; `matched` entries carry the join password the client needs.
 */
export type QueueEntryState = "searching" | "matched";

export interface QueueEntry {
	readonly ticketId: string;
	/** Identity resolved from the auth ticket. Enforces one active entry per user. */
	readonly userId: string;
	readonly format: MatchmakingFormat;
	readonly enteredAt: number;
	/** Requested wait, in ms, before an unrated bot game is accepted. Clamped by
	 * `clampBotFallbackDelay` when applied; absent means the ticket waits for a human only. */
	readonly botFallbackAfterMs?: number;
	/** Public name resolved at enqueue; null when the user has no resolvable name.
	 * The matched payload's opponentName comes from here — never from userId. */
	readonly displayName: string | null;
	/** Refreshed on every status poll; the TTL sweep drops entries that fall behind. */
	lastPollAt: number;
	state: QueueEntryState;
	/** Set when the entry transitions to `matched`; drives the grace-window sweep
	 * that frees the user (MATCHED_GRACE_MS) regardless of client polling. */
	matchedAt?: number;
	/** Set once matched — the exact string the client sends in CTOS_JOIN_GAME { pass }. */
	roomPassword?: string;
	/** Server room owning this reservation. Used to release both users atomically
	 * when an incomplete matchmaking lobby is aborted. */
	roomId?: number;
	opponentType?: OpponentType;
	/** Opponent's public display name; null when unresolved (never the raw userId). */
	opponentName?: string | null;
	rated?: boolean;
}
