/**
 * Exercises the real YGOProDuelingState.sendAllEvrp() — the private method that
 * serializes every duel record into the .evrp envelope and broadcasts the
 * chunked frames to every connected client after .yrp delivery.
 *
 * sendAllEvrp() only reads this.room and this.logger, so we invoke it on a
 * prototype instance with those two fields injected. This runs the production
 * method verbatim without the OCGCore spin-up the full constructor needs — and
 * unlike a hand-copied body, it breaks if the real method drifts.
 */

import { mock } from "jest-mock-extended";
import { gunzipSync } from "node:zlib";
import { ChatColor, YGOProStocChat } from "ygopro-msg-encode";
import { YGOProYrp } from "ygopro-yrp-encode";

import { Logger } from "@shared/logger/domain/Logger";
import {
	MatchReplayGameCapture,
	MatchReplaySeat,
} from "@shared/room/domain/match/domain/MatchReplayCapture";
import { DuelRecordMother } from "@test-support/mothers/room/DuelRecordMother";

import { DuelRecord } from "../DuelRecord";
import { YGOProDuelingState } from "./YGOProDuelingState";

const HOST_INFO = {
	lflist: 0,
	rule: 1,
	start_lp: 8000,
	start_hand: 5,
	draw_count: 1,
};

type TestableDuelingState = {
	sendAllEvrp(): Promise<Buffer | null>;
	sendAllReplays(): Promise<MatchReplayGameCapture[]>;
	replaySeats(): MatchReplaySeat[];
	broadcastReplay(index: number, total: number, replayBuffer: Buffer): void;
};

function makeClient() {
	return { sendMessageToClient: jest.fn() };
}

function makeRoom(overrides: Record<string, unknown> = {}) {
	return {
		players: [{ name: "P1" }, { name: "P2" }],
		hostInfo: HOST_INFO,
		duelRecords: [DuelRecordMother.create()],
		clients: [makeClient()],
		...overrides,
	};
}

// Bind room + logger onto a prototype instance and expose the private method,
// skipping the OCGCore-heavy constructor entirely.
function buildState(room: object, logger: Logger): TestableDuelingState {
	const state = Object.create(YGOProDuelingState.prototype);
	Object.assign(state, { room, logger });
	return state as TestableDuelingState;
}

describe("YGOProDuelingState.sendAllEvrp()", () => {
	describe("broadcast", () => {
		it("delivers at least one EVRP frame to a connected client", async () => {
			const client = makeClient();
			const room = makeRoom({ clients: [client] });

			await buildState(room, mock<Logger>()).sendAllEvrp();

			expect(client.sendMessageToClient).toHaveBeenCalled();
		});

		it("keeps every delivered frame within the 65535-byte ceiling", async () => {
			const client = makeClient();
			const room = makeRoom({ clients: [client] });

			await buildState(room, mock<Logger>()).sendAllEvrp();

			const frames = client.sendMessageToClient.mock.calls.map(([frame]: [Buffer]) => frame);
			for (const frame of frames) {
				expect(frame.length).toBeLessThanOrEqual(65535);
			}
		});

		it("delivers the same frame count to every connected client", async () => {
			const client1 = makeClient();
			const client2 = makeClient();
			const room = makeRoom({ clients: [client1, client2] });

			await buildState(room, mock<Logger>()).sendAllEvrp();

			expect(client1.sendMessageToClient).toHaveBeenCalledTimes(
				client2.sendMessageToClient.mock.calls.length,
			);
		});
	});

	it("returns the gzipped envelope it sent", async () => {
		const gz = await buildState(makeRoom(), mock<Logger>()).sendAllEvrp();

		expect(JSON.parse(gunzipSync(gz as Buffer).toString("utf8")).duels).toHaveLength(1);
	});

	describe("failure isolation", () => {
		function makeRoomWithBrokenRecord() {
			const broken = DuelRecordMother.create();
			jest.spyOn(broken, "toEvrpFrames").mockImplementation(() => {
				throw new Error("serialization failure");
			});
			return makeRoom({ duelRecords: [broken as DuelRecord] });
		}

		it("swallows a serialization error and returns no envelope", async () => {
			await expect(
				buildState(makeRoomWithBrokenRecord(), mock<Logger>()).sendAllEvrp(),
			).resolves.toBeNull();
		});

		it("logs the error when serialization throws", async () => {
			const logger = mock<Logger>();

			await buildState(makeRoomWithBrokenRecord(), logger).sendAllEvrp();

			expect(logger.error).toHaveBeenCalled();
		});

		it("delivers no frames when serialization throws", async () => {
			const client = makeClient();
			const room = makeRoomWithBrokenRecord();
			room.clients = [client];

			await buildState(room, mock<Logger>()).sendAllEvrp();

			expect(client.sendMessageToClient).not.toHaveBeenCalled();
		});
	});
});

describe("YGOProDuelingState.broadcastReplay()", () => {
	it("marks the replay hint as a system chat message", () => {
		const client = makeClient();
		const state = buildState(makeRoom({ clients: [client] }), mock<Logger>());

		state.broadcastReplay(1, 1, Buffer.from([0x17]));

		const hintFrame = client.sendMessageToClient.mock.calls[0]?.[0] as Buffer;
		const hint = new YGOProStocChat().fromPayload(hintFrame.subarray(3));
		expect(hint.player_type).toBe(ChatColor.LIGHTBLUE);
	});
});

describe("YGOProDuelingState.sendAllReplays()", () => {
	it("returns each game's yrp file with its result", async () => {
		const record = DuelRecordMother.create();
		record.winPosition = 1;
		record.winReason = 0;
		const state = buildState(makeRoom({ duelRecords: [record], isTag: false }), mock<Logger>());

		const [game] = await state.sendAllReplays();

		const seed = new YGOProYrp().fromYrp(game?.yrp as Uint8Array).header?.seedSequence ?? [];
		expect([...seed].slice(0, record.seed.length)).toEqual(record.seed);
		expect(game).toMatchObject({ winPosition: 1, winReason: 0, startedAt: record.startTime });
	});

	it("keeps a null file for a game whose yrp cannot be built", async () => {
		const broken = DuelRecordMother.create();
		jest.spyOn(broken, "toYrp").mockImplementation(() => {
			throw new Error("encode failure");
		});
		const client = makeClient();
		const state = buildState(
			makeRoom({ duelRecords: [broken], clients: [client] }),
			mock<Logger>(),
		);

		const games = await state.sendAllReplays();

		expect(games.map((game) => game.yrp)).toEqual([null]);
		expect(client.sendMessageToClient).not.toHaveBeenCalled();
	});
});

describe("YGOProDuelingState.replaySeats()", () => {
	it("keeps account ids and marks the bot seat without an id", () => {
		const players = [
			{ id: "user-1", team: 0, position: 0, isInternal: false },
			{ id: "bot-name-id", team: 1, position: 1, isInternal: true },
		];
		const state = buildState(makeRoom({ players }), mock<Logger>());

		expect(state.replaySeats()).toEqual([
			{ userId: "user-1", team: 0, position: 0, isBot: false },
			{ userId: null, team: 1, position: 1, isBot: true },
		]);
	});
});
