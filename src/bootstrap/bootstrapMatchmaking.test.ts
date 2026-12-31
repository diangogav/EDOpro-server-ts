// Verifies the composition-root wiring: the spawnBot dependency injected into
// MatchmakingQueue must request a bot using a (name, deck) identity pair from the
// per-format roster. The bot is requested with an EXPLICIT name and a deckOverride
// equal to the roster pair's deck.
//
// All singleton collaborators are mocked so no timers, sockets, or real windbot
// are touched. We capture the deps object passed to MatchmakingQueue.init and
// invoke its spawnBot directly.

import { EventEmitter } from "stream";

import { Logger } from "@shared/logger/domain/Logger";
import { SocketMock } from "@test-support/mocks/socket/SocketMock";

import { Commands } from "@shared/messages/Commands";
import { buildStocMatchmakingStatusFrame } from "@ygopro/matchmaking/protocol/matchmaking-protocol";
import {
	MatchmakingQueue,
	MatchmakingQueueDeps,
} from "@ygopro/matchmaking/application/MatchmakingQueue";
import { MatchmakingFormat } from "@ygopro/matchmaking/domain/QueueEntry";
import { FinalizeYGOProRoom } from "@ygopro/room/application/FinalizeYGOProRoom";
import YGOProRoomList from "@ygopro/room/infrastructure/YGOProRoomList";
import { WindbotModule } from "@ygopro/windbot/application/WindbotModule";

import { bootstrapMatchmaking } from "./bootstrapMatchmaking";

jest.mock("@ygopro/matchmaking/application/MatchmakingRoomFactory", () => ({
	createMatchmakingRoom: jest.fn(),
}));
jest.mock("@ygopro/room/application/FinalizeYGOProRoom", () => ({
	FinalizeYGOProRoom: { run: jest.fn() },
}));
jest.mock("@shared/ticket/infrastructure/redis/RedisTicketRepository");
jest.mock("@shared/user-profile/infrastructure/postgres/UserProfilePostgresRepository");

function fakeLogger(): Logger {
	const logger = {
		info: jest.fn(),
		error: jest.fn(),
		warn: jest.fn(),
		debug: jest.fn(),
		child: jest.fn(),
	} as unknown as Logger;
	(logger.child as jest.Mock).mockReturnValue(logger);
	return logger;
}

describe("bootstrapMatchmaking — spawnBot", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	function captureSpawnBot(): (roomId: number, format: MatchmakingFormat) => void {
		const captured: { spawnBot?: (roomId: number, format: MatchmakingFormat) => void } = {};
		jest.spyOn(MatchmakingQueue, "init").mockImplementation((d) => {
			captured.spawnBot = (
				d as unknown as { spawnBot: (roomId: number, format: MatchmakingFormat) => void }
			).spawnBot;
		});
		jest
			.spyOn(MatchmakingQueue, "getInstance")
			.mockReturnValue({ start: jest.fn() } as unknown as MatchmakingQueue);

		bootstrapMatchmaking(fakeLogger());

		if (!captured.spawnBot) throw new Error("MatchmakingQueue.init was not called");
		return captured.spawnBot;
	}

	it("requests the queue bot the catalog gives for the format, by its id", () => {
		const queueBot = { id: "AdvFenn", name: "Water Beatdown", deck: "AdvFenn" };
		const pickQueueBot = jest.fn().mockReturnValue(queueBot);
		const requestBot = jest.fn().mockResolvedValue({ bot: queueBot });
		jest.spyOn(WindbotModule, "isInitialized").mockReturnValue(true);
		jest.spyOn(WindbotModule, "getInstance").mockReturnValue({
			isEnabled: () => true,
			pickQueueBot,
			requestBot,
		} as unknown as WindbotModule);
		jest
			.spyOn(YGOProRoomList, "findById")
			.mockReturnValue({ finalizing: false } as unknown as ReturnType<
				typeof YGOProRoomList.findById
			>);

		const spawnBot = captureSpawnBot();
		spawnBot(123, "goat");

		expect(pickQueueBot).toHaveBeenCalledWith("goat");
		expect(requestBot).toHaveBeenCalledTimes(1);
		const [roomId, botId, isFinalizing, deckOverride] = requestBot.mock.calls[0];
		expect(roomId).toBe(123);
		expect(botId).toBe("AdvFenn");
		expect(typeof isFinalizing).toBe("function");
		expect(deckOverride).toBeUndefined();
	});

	it("closes the room and requests no bot when the format has no queue bot", () => {
		const requestBot = jest.fn();
		const room = { finalizing: false };
		jest.spyOn(WindbotModule, "isInitialized").mockReturnValue(true);
		jest.spyOn(WindbotModule, "getInstance").mockReturnValue({
			isEnabled: () => true,
			pickQueueBot: jest.fn().mockReturnValue(null),
			requestBot,
		} as unknown as WindbotModule);
		jest
			.spyOn(YGOProRoomList, "findById")
			.mockReturnValue(room as unknown as ReturnType<typeof YGOProRoomList.findById>);

		const spawnBot = captureSpawnBot();
		spawnBot(456, "jtp");

		expect(requestBot).not.toHaveBeenCalled();
		expect(FinalizeYGOProRoom.run).toHaveBeenCalledWith(room);
	});

	it("is a no-op when windbot is not initialized", () => {
		jest.spyOn(WindbotModule, "isInitialized").mockReturnValue(false);
		const getInstance = jest.spyOn(WindbotModule, "getInstance");

		const spawnBot = captureSpawnBot();
		spawnBot(123, "tcg");

		expect(getInstance).not.toHaveBeenCalled();
	});
});

describe("bootstrapMatchmaking — connection factory", () => {
	afterEach(() => {
		MatchmakingQueue.resetForTests();
		jest.restoreAllMocks();
	});

	it("returns a MatchmakingConnectionFactory", () => {
		const factory = bootstrapMatchmaking(fakeLogger());

		expect(typeof factory).toBe("function");
	});

	it("answers every CTOS matchmaking opcode with rejected/internal_error when matchmaking is not initialized", () => {
		const factory = bootstrapMatchmaking(fakeLogger());
		// Simulates the singleton becoming unavailable after bootstrap captured
		// the factory — the guard this scenario proves is defensive, not a path
		// index.ts's own composition order ever takes.
		MatchmakingQueue.resetForTests();

		const socket = new SocketMock();
		const send = jest.spyOn(socket, "send");
		const eventEmitter = new EventEmitter();
		factory(socket, eventEmitter);

		eventEmitter.emit(Commands.MATCHMAKING_AUTH as unknown as string, { data: Buffer.alloc(0) });
		eventEmitter.emit(Commands.MATCHMAKING_ENTER as unknown as string, { data: Buffer.alloc(0) });
		eventEmitter.emit(Commands.MATCHMAKING_CANCEL as unknown as string, { data: Buffer.alloc(0) });
		eventEmitter.emit(Commands.MATCHMAKING_ACCEPT as unknown as string, { data: Buffer.alloc(0) });
		eventEmitter.emit(Commands.MATCHMAKING_DECLINE as unknown as string, { data: Buffer.alloc(0) });

		const expectedFrame = buildStocMatchmakingStatusFrame("rejected", 0, "internal_error");
		expect(send).toHaveBeenCalledTimes(5);
		for (const call of send.mock.calls) {
			expect(call[0]).toEqual(expectedFrame);
		}
	});

	it("routes ACCEPT and DECLINE frames to the match-proposal responder", () => {
		const factory = bootstrapMatchmaking(fakeLogger());
		const socket = new SocketMock();
		const send = jest.spyOn(socket, "send");
		const eventEmitter = new EventEmitter();
		factory(socket, eventEmitter);

		eventEmitter.emit(Commands.MATCHMAKING_ACCEPT as unknown as string, { data: Buffer.alloc(0) });
		eventEmitter.emit(Commands.MATCHMAKING_DECLINE as unknown as string, { data: Buffer.alloc(0) });

		// An empty body is malformed: reaching the handler is what answers it.
		expect(send).toHaveBeenCalledTimes(2);
		for (const call of send.mock.calls) {
			expect(call[0]).toEqual(buildStocMatchmakingStatusFrame("rejected", 0, "malformed_frame"));
		}
	});
});
