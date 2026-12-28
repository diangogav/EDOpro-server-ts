import { EventEmitter } from "stream";

import YGOProRoomList from "../infrastructure/YGOProRoomList";
import { YGOProJoinHandler } from "./YGOProJoinHandler";
import { JoinContext } from "./join-strategies/JoinStrategy";
import { JoinStrategyRegistry } from "./join-strategies/JoinStrategyRegistry";

const makeLogger = () => ({
	child: jest.fn().mockReturnThis(),
	info: jest.fn(),
	warn: jest.fn(),
	error: jest.fn(),
	debug: jest.fn(),
});

const makeJoinMessage = (pass: string): { data: Buffer; previousMessage: Buffer } => {
	const previousMessage = Buffer.alloc(40, 0);
	Buffer.from("Player", "utf16le").copy(previousMessage, 0);
	const data = Buffer.alloc(48, 0);
	data.writeUInt16LE(0x1362, 0);
	for (let i = 0; i < pass.length; i++) {
		data.writeUInt16LE(pass.charCodeAt(i), 8 + i * 2);
	}

	return { data, previousMessage };
};

describe("YGOProJoinHandler — room codes", () => {
	let roomsSpy: jest.SpyInstance;

	const contextFor = async (pass: string): Promise<JoinContext> => {
		const resolve = jest.fn().mockReturnValue({ handle: jest.fn().mockResolvedValue(undefined) });
		const handler = new YGOProJoinHandler(
			new EventEmitter(),
			makeLogger() as never,
			{ id: "sock-room-code", send: jest.fn(), close: jest.fn(), destroy: jest.fn() } as never,
			{ errorMessage: jest.fn() } as never,
			{ resolve } as unknown as JoinStrategyRegistry,
		);
		await handler.handleJoinGame(makeJoinMessage(pass) as never);

		return resolve.mock.calls[0][0] as JoinContext;
	};

	beforeEach(() => {
		roomsSpy = jest.spyOn(YGOProRoomList, "getRooms").mockReturnValue([]);
	});

	afterEach(() => {
		roomsSpy.mockRestore();
	});

	it("gives the strategies the tokens of a code, as if the pass carried them", async () => {
		const ctx = await contextFor("~2VO557#ab12");

		expect(ctx.command).toBe("m,toot,tcgsegoc,casual");
		expect(ctx.rawPass).toBe("m,toot,tcgsegoc,casual#ab12");
		expect(ctx.password).toBe("ab12");
	});

	it("passes a command without a code through unchanged", async () => {
		const ctx = await contextFor("m,edison#Pw");

		expect(ctx.command).toBe("m,edison");
		expect(ctx.rawPass).toBe("m,edison#Pw");
	});
});
