import { Request, Response } from "express";

import { Logger } from "@shared/logger/domain/Logger";

import { ClientFunnelController } from "./ClientFunnelController";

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

describe("ClientFunnelController", () => {
	it("logs a step as one info line with the visitor and the account", () => {
		const logger = makeLogger();
		const res = makeResponse();

		new ClientFunnelController(logger).run(
			request({
				step: "duel_attempt",
				visitorId: "3f1c2a",
				userId: "user-7",
				clientVersion: "1.8.1",
				platform: "web",
			}),
			res,
		);

		expect(logger.info).toHaveBeenCalledWith("Client funnel: duel_attempt", {
			visitorId: "3f1c2a",
			userId: "user-7",
			clientVersion: "1.8.1",
			platform: "web",
		});
		expect(res.status).toHaveBeenCalledWith(204);
	});

	it("cuts an over-long visitor id", () => {
		const logger = makeLogger();

		new ClientFunnelController(logger).run(
			request({ step: "first_visit", visitorId: "v".repeat(500) }),
			makeResponse(),
		);

		const [, context] = logger.info.mock.calls[0] as [string, { visitorId: string }];
		expect(context.visitorId).toHaveLength(64);
	});

	it("rejects an unknown step without logging", () => {
		const logger = makeLogger();
		const res = makeResponse();

		new ClientFunnelController(logger).run(
			request({ step: "bought_gems", visitorId: "3f1c2a" }),
			res,
		);

		expect(res.status).toHaveBeenCalledWith(400);
		expect(logger.info).not.toHaveBeenCalled();
	});
});
