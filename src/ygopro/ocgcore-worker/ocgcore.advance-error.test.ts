import { mock } from "jest-mock-extended";
import { ChatColor, YGOProMsgWin, YGOProStocChat, YGOProStocGameMsg } from "ygopro-msg-encode";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { YGOProClient } from "@ygopro/client/domain/YGOProClient";
import { YGOProRoom } from "@ygopro/room/domain/YGOProRoom";
import { OCGCore } from "@ygopro/ocgcore-worker/ocgcore";

jest.mock("@ygopro/ocgcore-worker/ocgcore-worker", () => ({
	OcgcoreProcessTimeoutError: { is: () => false },
}));
jest.mock("@ygopro/ygopro", () => ({}));
jest.mock("@ygopro/room/domain/DuelRecord", () => ({}));

type WorkerStub = {
	advance: jest.Mock;
	resourceStats: jest.Mock;
	dispose: jest.Mock;
	finalize: jest.Mock;
};

type CoreInternals = { ocgcore: WorkerStub | null };

function makeWorker(error: Error): WorkerStub {
	return {
		// biome-ignore lint/correctness/useYield: the core fails before its first message
		advance: jest.fn(async function* () {
			throw error;
		}),
		resourceStats: jest.fn().mockResolvedValue(null),
		dispose: jest.fn().mockResolvedValue(undefined),
		finalize: jest.fn().mockResolvedValue(undefined),
	};
}

function makePlayer(team: number): YGOProClient {
	const player = mock<YGOProClient>();
	Object.assign(player, { team, position: team });

	return player;
}

function setup(error: Error) {
	const players = [makePlayer(0), makePlayer(1)];
	const room = mock<YGOProRoom>();
	Object.assign(room, {
		hostInfo: { time_limit: 0 },
		clients: players,
		players,
		spectators: [],
		isTag: false,
		isPositionSwapped: false,
		turn: 1,
	});
	room.getTeamPlayers.mockImplementation((team: number) => players.filter((p) => p.team === team));
	const logger = new LoggerMock();
	const errorSpy = jest.spyOn(logger, "error");
	const ocgCore = new OCGCore(room, logger);
	const worker = makeWorker(error);
	(ocgCore as unknown as CoreInternals).ocgcore = worker;

	return { ocgCore, worker, players, room, errorSpy };
}

function sentPayloads(player: YGOProClient): Buffer[] {
	return (player.sendMessageToClient as jest.Mock).mock.calls.map(([payload]) => payload as Buffer);
}

describe("OCGCore advance error", () => {
	const drawChat = Buffer.from(
		new YGOProStocChat()
			.fromPartial({
				player_type: ChatColor.RED,
				msg: "The duel has ended in a draw due to a server error.",
			})
			.toFullPayload(),
	);
	const drawMsg = new YGOProMsgWin().fromPartial({ type: 0x11, player: 2 });

	it("logs the original error with the timeout flag", async () => {
		const error = new Error("lua script failed");
		const { ocgCore, errorSpy } = setup(error);

		await ocgCore.advance();

		expect(errorSpy).toHaveBeenCalledWith("Error while advancing ocgcore", {
			error,
			isTimeout: false,
		});
	});

	it("sends the draw chat and the draw message to every player", async () => {
		const { ocgCore, players } = setup(new Error("lua script failed"));

		await ocgCore.advance();

		players.forEach((player, side) => {
			const expectedDraw = Buffer.from(
				new YGOProStocGameMsg().fromPartial({ msg: drawMsg.playerView(side) }).toFullPayload(),
			);
			expect(sentPayloads(player)).toEqual([drawChat, expectedDraw]);
		});
	});

	it("records the draw message in the duel record", async () => {
		const { ocgCore, room } = setup(new Error("lua script failed"));

		await ocgCore.advance();

		expect(room.saveMessageToDuelRecord).toHaveBeenCalledWith(expect.any(YGOProMsgWin));
	});

	it("disposes the worker and stops advancing", async () => {
		const { ocgCore, worker } = setup(new Error("lua script failed"));

		await ocgCore.advance();
		await ocgCore.advance();
		await new Promise((resolve) => setImmediate(resolve));

		expect(ocgCore.hasOcgcore()).toBe(false);
		expect(worker.advance).toHaveBeenCalledTimes(1);
		expect(worker.dispose).toHaveBeenCalledTimes(1);
	});

	it("stays quiet when the core was disposed before the worker answered", async () => {
		const { ocgCore, worker, players, errorSpy } = setup(new Error("Worker has been finalized"));
		worker.advance.mockImplementation(async function* () {
			ocgCore.dispose();
			yield* [];
			throw new Error("Worker has been finalized");
		});

		await ocgCore.advance();

		expect(errorSpy).not.toHaveBeenCalled();
		players.forEach((player) => expect(sentPayloads(player)).toEqual([]));
	});

	it("frees the core once when the duel is won and stops advancing", async () => {
		const { ocgCore, worker, players, errorSpy } = setup(new Error("Worker has been finalized"));
		const win = new YGOProMsgWin().fromPartial({ type: 0x1, player: 0 });
		worker.advance.mockImplementation(async function* () {
			yield { message: win };
			throw new Error("Worker has been finalized");
		});

		await ocgCore.advance();
		ocgCore.dispose();
		await new Promise((resolve) => setImmediate(resolve));

		expect(ocgCore.hasOcgcore()).toBe(false);
		expect(worker.dispose).toHaveBeenCalledTimes(1);
		expect(errorSpy).not.toHaveBeenCalled();
		players.forEach((player) => expect(sentPayloads(player)).toEqual([]));
	});
});
