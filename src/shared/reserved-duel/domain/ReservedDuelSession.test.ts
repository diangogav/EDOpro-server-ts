import { Reservation } from "./Reservation";
import { ReservedDuelRecorder, ReservedDuelSession } from "./ReservedDuelSession";

const makeReservation = (overrides: Partial<Reservation> = {}): Reservation => ({
	id: "Ab3dEf6hIj9kLm2n",
	format: "edison",
	mode: "single",
	participants: [
		{ seat: 0, kind: "user", userId: "user-1", requiredDeck: { main: [1], extra: [], side: [] } },
		{ seat: 1, kind: "user", userId: "user-2", requiredDeck: null },
	],
	options: {
		spectators: false,
		listed: false,
		reconnect: false,
		deckLock: "exact",
		lobbyTimeoutSeconds: 120,
	},
	...overrides,
});

const makeRecorder = (): jest.Mocked<ReservedDuelRecorder> => ({
	started: jest.fn(),
	abandoned: jest.fn(),
	release: jest.fn(),
});

describe("ReservedDuelSession", () => {
	it("records an abandon and releases the reservation when the room closes without a game over", () => {
		const recorder = makeRecorder();
		const session = new ReservedDuelSession(makeReservation(), recorder);

		session.close({ seat: 0, reason: "disconnect" });

		expect(recorder.abandoned).toHaveBeenCalledWith("Ab3dEf6hIj9kLm2n", {
			seat: 0,
			reason: "disconnect",
		});
		expect(recorder.release).toHaveBeenCalledWith("Ab3dEf6hIj9kLm2n");
	});

	it("leaves the outcome to the game-over subscriber once a game over was dispatched", () => {
		const recorder = makeRecorder();
		const session = new ReservedDuelSession(makeReservation(), recorder);

		session.markGameOver();
		session.close({ seat: 1, reason: "disconnect" });

		expect(recorder.abandoned).not.toHaveBeenCalled();
		expect(recorder.release).toHaveBeenCalledTimes(1);
	});

	it("closes once", () => {
		const recorder = makeRecorder();
		const session = new ReservedDuelSession(makeReservation(), recorder);

		session.close({ seat: null, reason: "room_closed" });
		session.close({ seat: 0, reason: "disconnect" });

		expect(recorder.abandoned).toHaveBeenCalledTimes(1);
		expect(recorder.release).toHaveBeenCalledTimes(1);
	});

	it("records an abandon after the start as a started duel, so a quick quit is a loss", () => {
		const recorder = makeRecorder();
		const session = new ReservedDuelSession(makeReservation(), recorder);

		session.markStarted("match-1");
		session.close({ seat: 0, reason: "disconnect" });

		expect(recorder.abandoned).toHaveBeenCalledWith("Ab3dEf6hIj9kLm2n", {
			seat: 0,
			reason: "disconnect",
			started: true,
		});
	});

	it("marks the first duel start only once", () => {
		const recorder = makeRecorder();
		const session = new ReservedDuelSession(makeReservation(), recorder);

		session.markStarted("match-1");
		session.markStarted("match-1");

		expect(session.hasStarted).toBe(true);
		expect(recorder.started).toHaveBeenCalledTimes(1);
		expect(recorder.started).toHaveBeenCalledWith("Ab3dEf6hIj9kLm2n", "match-1");
	});

	it("checks decks only for seats with a required deck", () => {
		const session = new ReservedDuelSession(makeReservation(), makeRecorder());

		expect(session.acceptsDeck(0, { main: [1], extra: [], side: [] })).toBe(true);
		expect(session.acceptsDeck(0, { main: [2], extra: [], side: [] })).toBe(false);
		expect(session.acceptsDeck(1, { main: [2], extra: [], side: [] })).toBe(true);
	});

	it("blames the first absent human seat, then the first unready one, else nobody", () => {
		const session = new ReservedDuelSession(makeReservation(), makeRecorder());

		expect(session.noShowSeat([0], [0])).toBe(1);
		expect(session.noShowSeat([0, 1], [1])).toBe(0);
		expect(session.noShowSeat([0, 1], [0, 1])).toBeNull();
	});

	it("maps users to their seats", () => {
		const session = new ReservedDuelSession(makeReservation(), makeRecorder());

		expect(session.seatOfUser("user-2")).toBe(1);
		expect(session.seatOfUser("stranger")).toBeNull();
		expect(session.userIds).toEqual(["user-1", "user-2"]);
		expect(session.botSeat()).toBeNull();
	});

	it("seats each bot of a bot-only duel on the seat its token named", () => {
		const session = new ReservedDuelSession(
			makeReservation({
				participants: [
					{ seat: 0, kind: "windbot", botName: "Blackwing" },
					{ seat: 1, kind: "windbot", botName: "Lightsworn" },
				],
			}),
			makeRecorder(),
		);

		expect(session.botSeat(1)).toBe(1);
		expect(session.botSeat(0)).toBe(0);
		expect(session.botSeat()).toBe(0);
		expect(session.userIds).toEqual([]);
		expect(session.noShowSeat([], [])).toBeNull();
	});

	it("keeps a lone bot on its own seat whatever seat is asked for", () => {
		const session = new ReservedDuelSession(
			makeReservation({
				participants: [
					{ seat: 0, kind: "user", userId: "user-1", requiredDeck: null },
					{ seat: 1, kind: "windbot", botName: "Haunted" },
				],
			}),
			makeRecorder(),
		);

		expect(session.botSeat(0)).toBe(1);
		expect(session.botSeat(undefined)).toBe(1);
	});
});

describe("ReservedDuelSession with a lobby kept open until a deadline", () => {
	const T0 = Date.parse("2027-01-07T00:02:00.000Z");
	const DEADLINE = Date.parse("2027-01-07T00:07:00.000Z");
	const at = (seconds: number): number => T0 + seconds * 1000;
	const open = (deadline: number | null = DEADLINE): ReservedDuelSession => {
		const base = makeReservation();

		return new ReservedDuelSession(
			makeReservation({
				options: {
					...base.options,
					lobby: "open_until_deadline",
					...(deadline === null ? {} : { lobbyDeadlineAt: deadline }),
				},
			}),
			makeRecorder(),
		);
	};

	it("waits until the deadline the reservation names, within a second and an hour", () => {
		expect(open().lobbyDelayMs(at(0))).toBe(300_000);
		expect(open().lobbyDelayMs(at(299.5))).toBe(1000);
		expect(open().lobbyDelayMs(at(400))).toBe(1000);
		expect(open(at(3 * 3600)).lobbyDelayMs(at(0))).toBe(3_600_000);
	});

	it("falls back to the lobby timeout with no deadline, and for a lobby that closes when empty", () => {
		expect(open(null).lobbyDelayMs(at(0))).toBe(120_000);
		expect(new ReservedDuelSession(makeReservation(), makeRecorder()).lobbyDelayMs(at(0))).toBe(
			120_000,
		);
	});

	it("does not keep the lobby open for a reservation with a bot seat", () => {
		const base = makeReservation();
		const session = new ReservedDuelSession(
			makeReservation({
				participants: [base.participants[0], { seat: 1, kind: "windbot", botName: "Haunted" }],
				options: { ...base.options, lobby: "open_until_deadline" },
			}),
			makeRecorder(),
		);

		expect(session.keepsLobbyOpen).toBe(false);
	});

	it("adds up the stays of a seat that leaves and comes back", () => {
		const session = open();
		session.seatEntered(0, at(0));
		session.seatEntered(0, at(5));
		session.seatLeft(0, at(40));
		session.seatLeft(0, at(50));
		session.seatEntered(0, at(100));

		expect(session.presenceMs(0, at(130))).toBe(70_000);
		expect(session.presenceMs(1, at(130))).toBe(0);
	});

	it("gives the lobby to the one seat that is inside at the deadline", () => {
		const session = open();
		session.seatEntered(0, at(0));
		session.seatLeft(0, at(240));
		session.seatEntered(1, at(290));

		expect(session.lobbyVerdict([1], [], at(300))).toEqual({ seat: 0, reason: "lobby_absent" });
	});

	it("gives it to the seat that waited longer when nobody is inside", () => {
		const session = open();
		session.seatEntered(0, at(0));
		session.seatLeft(0, at(240));
		session.seatEntered(1, at(250));
		session.seatLeft(1, at(280));

		expect(session.lobbyVerdict([], [], at(300))).toEqual({ seat: 1, reason: "lobby_outwaited" });
	});

	it("gives it to the only seat that ever came when nobody is inside", () => {
		const session = open();
		session.seatEntered(1, at(10));
		session.seatLeft(1, at(12));

		expect(session.lobbyVerdict([], [], at(300))).toEqual({ seat: 0, reason: "lobby_outwaited" });
	});

	it("breaks equal waits against the seat that came later", () => {
		const session = open();
		session.seatEntered(1, at(0));
		session.seatLeft(1, at(60));
		session.seatEntered(0, at(100));
		session.seatLeft(0, at(160));

		expect(session.lobbyVerdict([], [], at(300))).toEqual({ seat: 0, reason: "lobby_outwaited" });
	});

	it("decides between two seats inside by who is ready, then by who waited longer", () => {
		const session = open();
		session.seatEntered(0, at(0));
		session.seatEntered(1, at(200));

		expect(session.lobbyVerdict([0, 1], [1], at(300))).toEqual({
			seat: 0,
			reason: "lobby_unready",
		});
		expect(session.lobbyVerdict([0, 1], [], at(300))).toEqual({ seat: 1, reason: "lobby_unready" });
		expect(session.lobbyVerdict([0, 1], [0, 1], at(300))).toEqual({
			seat: 1,
			reason: "lobby_unready",
		});
	});

	it("has no verdict when no seat ever entered", () => {
		expect(open().lobbyVerdict([], [], at(300))).toBeNull();
	});
});
