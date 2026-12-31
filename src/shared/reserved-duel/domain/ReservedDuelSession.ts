import { deckHonoursLock } from "./DeckLock";
import { RequiredDeck, Reservation, UserParticipant, WindbotParticipant } from "./Reservation";
import { ReservedDuelAbandon } from "./ReservedDuelRepository";

/**
 * Side effects a reserved room triggers while it lives. Calls are
 * fire-and-forget: a duel never waits on persistence.
 */
export interface ReservedDuelRecorder {
	started(reservationId: string, matchId: string): void;
	abandoned(reservationId: string, abandon: ReservedDuelAbandon): void;
	release(reservationId: string): void;
}

/** Longest an open lobby waits for its deadline, whatever the reservation asks. */
export const MAX_OPEN_LOBBY_MS = 60 * 60 * 1000;
const MIN_OPEN_LOBBY_MS = 1000;

type SeatPresence = {
	/** When the seat first entered the lobby; null while it never has. */
	firstAt: number | null;
	/** When its current stay began; null while it is outside. */
	since: number | null;
	/** Time of the stays already ended. */
	pastMs: number;
};

/**
 * The reservation a room was built from, plus the room's progress against it.
 *
 * Exactly one terminal outcome is ever written per reservation: once a game
 * over has been dispatched the result belongs to the game-over subscriber, and
 * closing the room records an abandon only when that never happened.
 */
export class ReservedDuelSession {
	private started = false;
	private gameOver = false;
	private closed = false;
	private readonly presence = new Map<number, SeatPresence>();

	constructor(
		public readonly reservation: Reservation,
		private readonly recorder: ReservedDuelRecorder,
	) {}

	public get id(): string {
		return this.reservation.id;
	}

	public get isSingle(): boolean {
		return this.reservation.mode === "single";
	}

	public get allowsSpectators(): boolean {
		return this.reservation.options.spectators;
	}

	public get allowsReconnect(): boolean {
		return this.reservation.options.reconnect;
	}

	public get isListed(): boolean {
		return this.reservation.options.listed;
	}

	public get lobbyTimeoutMs(): number {
		return this.reservation.options.lobbyTimeoutSeconds * 1000;
	}

	/**
	 * Whether the lobby waits for its deadline instead of ending when its last
	 * human leaves. Only two humans can keep one open: a bot never comes back.
	 */
	public get keepsLobbyOpen(): boolean {
		return this.reservation.options.lobby === "open_until_deadline" && this.bots.length === 0;
	}

	/**
	 * How long from `now` until the lobby is decided: up to the reservation's
	 * deadline when it keeps the lobby open and names one, else the lobby
	 * timeout. A deadline already past, or absurdly far, is brought into range.
	 */
	public lobbyDelayMs(now: number): number {
		const deadline = this.reservation.options.lobbyDeadlineAt;
		if (!this.keepsLobbyOpen || deadline === undefined) {
			return this.lobbyTimeoutMs;
		}

		return Math.min(Math.max(deadline - now, MIN_OPEN_LOBBY_MS), MAX_OPEN_LOBBY_MS);
	}

	/** A seat came into the lobby. */
	public seatEntered(seat: number, now: number): void {
		const stay = this.presence.get(seat) ?? { firstAt: null, since: null, pastMs: 0 };
		if (stay.since === null) {
			stay.since = now;
		}
		stay.firstAt ??= now;
		this.presence.set(seat, stay);
	}

	/** A seat left the lobby; the time it stayed is kept. */
	public seatLeft(seat: number, now: number): void {
		const stay = this.presence.get(seat);
		if (!stay || stay.since === null) {
			return;
		}
		stay.pastMs += Math.max(0, now - stay.since);
		stay.since = null;
	}

	/** The time a seat has spent in the lobby so far. */
	public presenceMs(seat: number, now: number): number {
		const stay = this.presence.get(seat);
		if (!stay) {
			return 0;
		}

		return stay.pastMs + (stay.since === null ? 0 : Math.max(0, now - stay.since));
	}

	/**
	 * Who loses an open lobby whose deadline came with no duel started.
	 * `inside` and `ready` are the human seats in the room right now.
	 *
	 * One seat inside: the other loses (`lobby_absent`). Both inside: the one
	 * that is not ready loses, else the one that waited less (`lobby_unready`).
	 * Nobody inside: the one that waited less loses (`lobby_outwaited`). Equal
	 * waits go against the seat that came later. Null when no seat ever entered.
	 */
	public lobbyVerdict(
		inside: readonly number[],
		ready: readonly number[],
		now: number,
	): ReservedDuelAbandon | null {
		const seats = this.users.map((user) => user.seat);
		const present = seats.filter((seat) => inside.includes(seat));
		if (present.length === 1) {
			const loser = seats.find((seat) => seat !== present[0]);

			return loser === undefined ? null : { seat: loser, reason: "lobby_absent" };
		}
		if (present.length > 1) {
			const unready = present.filter((seat) => !ready.includes(seat));
			const loser = unready.length === 1 ? unready[0] : this.waitedLess(present, now);

			return loser === null ? null : { seat: loser, reason: "lobby_unready" };
		}
		const came = seats.filter((seat) => this.presence.get(seat)?.firstAt != null);
		if (came.length === 0) {
			return null;
		}
		const loser =
			came.length === 1 ? seats.find((seat) => seat !== came[0]) : this.waitedLess(came, now);

		return loser === undefined || loser === null
			? null
			: { seat: loser, reason: "lobby_outwaited" };
	}

	/** Of two seats, the one with less time in the lobby; on a tie, the later to come. */
	private waitedLess(seats: readonly number[], now: number): number | null {
		const [first, second] = seats;
		if (first === undefined || second === undefined) {
			return null;
		}
		const byTime = this.presenceMs(first, now) - this.presenceMs(second, now);
		if (byTime !== 0) {
			return byTime < 0 ? first : second;
		}
		const firstAt = this.presence.get(first)?.firstAt ?? Number.POSITIVE_INFINITY;
		const secondAt = this.presence.get(second)?.firstAt ?? Number.POSITIVE_INFINITY;

		return firstAt <= secondAt ? second : first;
	}

	public get hasStarted(): boolean {
		return this.started;
	}

	public get hasGameOver(): boolean {
		return this.gameOver;
	}

	public get users(): readonly UserParticipant[] {
		return this.reservation.participants.filter(
			(participant): participant is UserParticipant => participant.kind === "user",
		);
	}

	public get bots(): readonly WindbotParticipant[] {
		return this.reservation.participants.filter(
			(participant): participant is WindbotParticipant => participant.kind === "windbot",
		);
	}

	public get userIds(): string[] {
		return this.users.map((user) => user.userId);
	}

	public seatOfUser(userId: string | undefined): number | null {
		return this.users.find((user) => user.userId === userId)?.seat ?? null;
	}

	/**
	 * The seat a bot connection takes: the one its join token named, when that
	 * is a bot seat (a room with two bots has to tell them apart), else the
	 * first bot seat.
	 */
	public botSeat(requested?: number): number | null {
		const named = this.bots.find((bot) => bot.seat === requested);
		return (named ?? this.bots[0])?.seat ?? null;
	}

	/** Seats with no deck requirement accept any deck the banlist accepts. */
	public acceptsDeck(seat: number, deck: RequiredDeck): boolean {
		const required = this.users.find((user) => user.seat === seat)?.requiredDeck;
		if (!required) {
			return true;
		}

		return deckHonoursLock(this.reservation.options.deckLock, required, deck);
	}

	/** With an exact lock the deck cannot change once the seat is ready. */
	public get locksReadyDeck(): boolean {
		return this.reservation.options.deckLock === "exact";
	}

	/**
	 * Which seat to blame when the lobby times out: the first human seat that
	 * never sat, else the first human seat that never readied. Null when every
	 * human is there and ready, so only a bot is missing.
	 */
	public noShowSeat(seated: readonly number[], ready: readonly number[]): number | null {
		const absent = this.users.find((user) => !seated.includes(user.seat));
		if (absent) {
			return absent.seat;
		}

		return this.users.find((user) => !ready.includes(user.seat))?.seat ?? null;
	}

	public markStarted(matchId: string): void {
		if (this.started) {
			return;
		}
		this.started = true;
		this.recorder.started(this.id, matchId);
	}

	public markGameOver(): void {
		this.gameOver = true;
	}

	/** Called once when the room is torn down. */
	public close(abandon: ReservedDuelAbandon): void {
		if (this.closed) {
			return;
		}
		this.closed = true;
		if (!this.gameOver) {
			// The start write runs in the background and may land after this
			// abandon; carrying the flag keeps a quick quit counted as started.
			this.recorder.abandoned(this.id, this.started ? { ...abandon, started: true } : abandon);
		}
		this.recorder.release(this.id);
	}
}
