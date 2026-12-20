import { Request, Response } from "express";

import { Logger } from "@shared/logger/domain/Logger";

import { ClientDiagnosticsController } from "./ClientDiagnosticsController";

const makeResponse = (): jest.Mocked<Response> =>
	({
		status: jest.fn().mockReturnThis(),
		json: jest.fn().mockReturnThis(),
		end: jest.fn().mockReturnThis(),
	}) as unknown as jest.Mocked<Response>;

const makeLogger = (): jest.Mocked<Logger> =>
	({
		debug: jest.fn(),
		error: jest.fn(),
		info: jest.fn(),
		warn: jest.fn(),
		child: jest.fn(),
	}) as unknown as jest.Mocked<Logger>;

const request = (body: unknown): Request => ({ body, ip: "203.0.113.7" }) as unknown as Request;

describe("ClientDiagnosticsController", () => {
	it("logs a stall report as one warning with its duel context", () => {
		const logger = makeLogger();
		const res = makeResponse();

		new ClientDiagnosticsController(logger).run(
			request({
				kind: "stall",
				message: "Duel step did not start",
				state: "select-announce-card",
				lastMessage: "MSG_ANNOUNCE_CARD",
				waitedMs: 15000,
				player: "Chazz",
				room: "9052",
			}),
			res,
		);

		expect(logger.warn).toHaveBeenCalledWith("Client diagnostic: Duel step did not start", {
			kind: "stall",
			state: "select-announce-card",
			lastMessage: "MSG_ANNOUNCE_CARD",
			waitedMs: 15000,
			player: "Chazz",
			room: "9052",
			ip: "203.0.113.7",
		});
		expect(res.status).toHaveBeenCalledWith(204);
	});

	it("cuts long fields so one report stays one bounded line", () => {
		const logger = makeLogger();

		new ClientDiagnosticsController(logger).run(
			request({ kind: "error", message: "x".repeat(5000), stack: "y".repeat(9000) }),
			makeResponse(),
		);

		const [message, context] = logger.warn.mock.calls[0] as [string, { stack: string }];
		expect(message).toHaveLength("Client diagnostic: ".length + 500);
		expect(context.stack).toHaveLength(2000);
	});

	it("logs a duel performance summary as information, not as a warning", () => {
		const logger = makeLogger();
		const res = makeResponse();
		const perf = {
			durationS: 300,
			measuredS: 40,
			avgFps: 38,
			frameP95Ms: 45,
			longFrames: 120,
			longTasks: 24,
			longTaskMs: 6300,
			longTaskMaxMs: 1200,
			startBlockedMs: 4100,
			profile: "balanced",
			dpr: 2.63,
			viewport: "800x360",
			cores: 8,
			memoryGb: null,
		};

		new ClientDiagnosticsController(logger).run(
			request({ kind: "perf", message: "duel perf", player: "Chazz", perf }),
			res,
		);

		expect(logger.info).toHaveBeenCalledWith("Client diagnostic: duel perf", {
			kind: "perf",
			player: "Chazz",
			perf,
			ip: "203.0.113.7",
		});
		expect(logger.warn).not.toHaveBeenCalled();
		expect(res.status).toHaveBeenCalledWith(204);
	});

	it("rejects a performance summary with an impossible value", () => {
		const logger = makeLogger();
		const res = makeResponse();

		new ClientDiagnosticsController(logger).run(
			request({ kind: "perf", message: "duel perf", perf: { avgFps: -5 } }),
			res,
		);

		expect(res.status).toHaveBeenCalledWith(400);
		expect(logger.info).not.toHaveBeenCalled();
	});

	it("rejects a report of an unknown kind without logging it", () => {
		const logger = makeLogger();
		const res = makeResponse();

		new ClientDiagnosticsController(logger).run(request({ kind: "chat", message: "hi" }), res);

		expect(res.status).toHaveBeenCalledWith(400);
		expect(logger.warn).not.toHaveBeenCalled();
	});
});
