import { HandResult, YGOProCtosHandResult } from "ygopro-msg-encode";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { decodeClientPacket } from "@ygopro/messages/decodeClientPacket";

describe("decodeClientPacket", () => {
	it("returns the decoded packet", () => {
		const logger = new LoggerMock();
		const warn = jest.spyOn(logger, "warn");

		const packet = decodeClientPacket(
			new YGOProCtosHandResult(),
			Buffer.from([HandResult.PAPER]),
			logger,
		);

		expect(packet?.res).toBe(HandResult.PAPER);
		expect(warn).not.toHaveBeenCalled();
	});

	it("drops a packet with an enum value out of range and logs why", () => {
		const logger = new LoggerMock();
		const warn = jest.spyOn(logger, "warn");

		const packet = decodeClientPacket(new YGOProCtosHandResult(), Buffer.from([5]), logger);

		expect(packet).toBeNull();
		expect(warn).toHaveBeenCalledWith(
			expect.stringMatching(/^Protocol decode error: Invalid enum value/),
		);
	});
});
