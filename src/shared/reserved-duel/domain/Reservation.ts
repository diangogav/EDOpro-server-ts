/**
 * A reserved duel: a room the server builds from a reservation someone else
 * wrote ahead of time, instead of from a client's join string. The reservation
 * fixes who sits where, which deck each user must bring and how the room
 * behaves; the server only claims it, plays it and records the outcome under
 * the reservation id.
 */

export type ReservationMode = "single" | "match";
export type DeckLockKind = "exact" | "registered";

export type RequiredDeck = {
	readonly main: readonly number[];
	readonly extra: readonly number[];
	readonly side: readonly number[];
};

export type UserParticipant = {
	readonly seat: number;
	readonly kind: "user";
	readonly userId: string;
	readonly requiredDeck: RequiredDeck | null;
};

export type WindbotParticipant = {
	readonly seat: number;
	readonly kind: "windbot";
	readonly botName: string;
};

export type ReservationParticipant = UserParticipant | WindbotParticipant;

/**
 * What an emptied lobby does. `close_when_empty`: the room ends when its last
 * human leaves. `open_until_deadline`: the room waits for its deadline whoever
 * enters or leaves, and a seat may come back in.
 */
export type LobbyPolicy = "close_when_empty" | "open_until_deadline";

export type ReservationOptions = {
	readonly spectators: boolean;
	readonly listed: boolean;
	readonly reconnect: boolean;
	readonly deckLock: DeckLockKind;
	readonly lobbyTimeoutSeconds: number;
	/** Unset reads as `close_when_empty`. */
	readonly lobby?: LobbyPolicy;
	/**
	 * When an `open_until_deadline` lobby is decided, as epoch milliseconds.
	 * Unset: the lobby timeout after the room opens.
	 */
	readonly lobbyDeadlineAt?: number;
	/** Seconds each player has per turn; the room's default applies when unset. */
	readonly turnTimeSeconds?: number;
};

export type Reservation = {
	readonly id: string;
	readonly format: string;
	readonly mode: ReservationMode;
	readonly participants: readonly ReservationParticipant[];
	readonly options: ReservationOptions;
};

/** First segment of the join password: "rv#<id>". */
export const RESERVATION_COMMAND = "rv";
export const RESERVATION_ID_PATTERN = /^[0-9A-Za-z]{16}$/;
export const RESERVATION_VERSION = 1;
export const DEFAULT_LOBBY_TIMEOUT_SECONDS = 120;
/** The turn times the room's rule parser can express exactly: whole seconds, one minute up. */
/** Where the issuer announces a reservation with no user seat; the message is its id. */
export const RESERVATION_OPEN_CHANNEL = "duel:reservation:open";
export const MIN_TURN_TIME_SECONDS = 60;
export const MAX_TURN_TIME_SECONDS = 998;

/** Redis key shared with whoever issues and revokes reservations. */
export function reservationKey(id: string): string {
	return `duel:reservation:${id}`;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Redis' cjson re-encodes an empty array as an empty object once the claim
// script has rewritten the payload, so both shapes read as an empty list.
function asList(value: unknown): unknown[] | null {
	if (Array.isArray(value)) {
		return value;
	}
	if (isObject(value) && Object.keys(value).length === 0) {
		return [];
	}

	return null;
}

function asCardList(value: unknown): number[] | null {
	const list = asList(value ?? []);
	if (!list || !list.every((code) => Number.isInteger(code) && (code as number) > 0)) {
		return null;
	}

	return list as number[];
}

function parseRequiredDeck(value: unknown): RequiredDeck | null | undefined {
	if (value === undefined || value === null) {
		return null;
	}
	if (!isObject(value)) {
		return undefined;
	}
	const main = asCardList(value.main);
	const extra = asCardList(value.extra);
	const side = asCardList(value.side);
	if (!main || !extra || !side) {
		return undefined;
	}

	return { main, extra, side };
}

function parseParticipant(value: unknown): ReservationParticipant | null {
	if (!isObject(value) || (value.seat !== 0 && value.seat !== 1)) {
		return null;
	}
	if (value.kind === "user" && typeof value.userId === "string" && value.userId !== "") {
		const requiredDeck = parseRequiredDeck(value.requiredDeck);
		if (requiredDeck === undefined) {
			return null;
		}

		return { seat: value.seat, kind: "user", userId: value.userId, requiredDeck };
	}
	if (value.kind === "windbot" && typeof value.botName === "string" && value.botName !== "") {
		return { seat: value.seat, kind: "windbot", botName: value.botName };
	}

	return null;
}

function isBotOnlyDuel(seated: ReservationParticipant[], mode: "single" | "match"): boolean {
	const names = seated.map((participant) =>
		participant.kind === "windbot" ? participant.botName : null,
	);
	return mode === "single" && names[0] !== null && names[1] !== null && names[0] !== names[1];
}

/** No user seat: the server opens the room itself instead of waiting for a claim. */
export function isBotOnlyReservation(reservation: Pick<Reservation, "participants">): boolean {
	return reservation.participants.every((participant) => participant.kind === "windbot");
}

function parseOptions(value: unknown): ReservationOptions | null {
	const options = isObject(value) ? value : {};
	const deckLock = options.deckLock ?? "exact";
	if (deckLock !== "exact" && deckLock !== "registered") {
		return null;
	}
	const timeout = options.lobbyTimeoutSeconds ?? DEFAULT_LOBBY_TIMEOUT_SECONDS;
	if (typeof timeout !== "number" || !Number.isFinite(timeout) || timeout <= 0) {
		return null;
	}
	const turnTime = options.turnTimeSeconds;
	if (turnTime !== undefined && turnTime !== null && !isTurnTime(turnTime)) {
		return null;
	}
	const lobby = options.lobby ?? "close_when_empty";
	if (lobby !== "close_when_empty" && lobby !== "open_until_deadline") {
		return null;
	}
	const deadline = parseLobbyDeadline(lobby, options.lobbyDeadlineAt);
	if (deadline === null) {
		return null;
	}

	return {
		spectators: options.spectators === true,
		listed: options.listed === true,
		reconnect: options.reconnect === true,
		deckLock,
		lobbyTimeoutSeconds: timeout,
		...(lobby === "open_until_deadline" ? { lobby } : {}),
		...(deadline === undefined ? {} : { lobbyDeadlineAt: deadline }),
		...(typeof turnTime === "number" ? { turnTimeSeconds: turnTime } : {}),
	};
}

/**
 * The deadline of an open lobby: an ISO instant. Undefined when none is given
 * or the lobby closes when empty (the value is then ignored); null when it is
 * given and cannot be read.
 */
function parseLobbyDeadline(lobby: LobbyPolicy, value: unknown): number | undefined | null {
	if (lobby !== "open_until_deadline" || value === undefined || value === null) {
		return undefined;
	}
	if (typeof value !== "string") {
		return null;
	}
	const at = Date.parse(value);

	return Number.isNaN(at) ? null : at;
}

function isTurnTime(value: unknown): value is number {
	return (
		Number.isInteger(value) &&
		(value as number) >= MIN_TURN_TIME_SECONDS &&
		(value as number) <= MAX_TURN_TIME_SECONDS
	);
}

/**
 * Reads a stored reservation. Anything the server cannot honour exactly
 * (unknown version, a seat other than 0/1, two participants on one seat, a
 * malformed deck) yields null: a reservation is never played half-understood.
 * A reservation with no human is two different WindBots in a single duel: the
 * server opens it itself, and WindBot never submits a side deck, so a match
 * would stall between duels; two bots of one name would be refused the second
 * seat by the lobby's name check.
 */
export function parseReservation(raw: string): Reservation | null {
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!isObject(value) || value.v !== RESERVATION_VERSION) {
		return null;
	}
	if (
		typeof value.reservationId !== "string" ||
		!RESERVATION_ID_PATTERN.test(value.reservationId)
	) {
		return null;
	}
	if (typeof value.format !== "string" || value.format === "") {
		return null;
	}
	if (value.mode !== "single" && value.mode !== "match") {
		return null;
	}

	const participants = (asList(value.participants) ?? []).map(parseParticipant);
	if (participants.length !== 2 || participants.some((participant) => participant === null)) {
		return null;
	}
	const seated = participants as ReservationParticipant[];
	if (seated[0].seat === seated[1].seat) {
		return null;
	}
	if (!seated.some((p) => p.kind === "user") && !isBotOnlyDuel(seated, value.mode)) {
		return null;
	}

	const options = parseOptions(value.options);
	if (!options) {
		return null;
	}

	return {
		id: value.reservationId,
		format: value.format.toLowerCase(),
		mode: value.mode,
		participants: [...seated].sort((a, b) => a.seat - b.seat),
		options,
	};
}
