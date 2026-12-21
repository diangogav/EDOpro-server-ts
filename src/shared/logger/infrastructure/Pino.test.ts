import { PassThrough } from "stream";

import { parseLogFormat, parseLogLevel, Pino } from "./Pino";

function captureLines(stream: PassThrough): string[] {
	const lines: string[] = [];
	stream.on("data", (chunk: Buffer) => {
		lines.push(...chunk.toString().split("\n").filter(Boolean));
	});

	return lines;
}

describe("Pino", () => {
	it("writes one JSON object per line with the context fields in json format", async () => {
		const stream = new PassThrough();
		const lines = captureLines(stream);
		const logger = Pino.create("json", stream);

		logger.child({ roomId: 7 }).info("duel.resources", { cpuSeconds: 1.5 });
		await new Promise((resolve) => setImmediate(resolve));

		expect(lines).toHaveLength(1);
		expect(JSON.parse(lines[0])).toMatchObject({
			level: 30,
			msg: "duel.resources",
			roomId: 7,
			cpuSeconds: 1.5,
		});
	});

	it("writes the message, stack and cause of an error passed in the context", async () => {
		const stream = new PassThrough();
		const lines = captureLines(stream);
		const logger = Pino.create("json", stream);
		const error = new Error("worker crashed", { cause: new Error("lua panic") });

		logger.error("Error while advancing ocgcore", { error, isTimeout: false });
		await new Promise((resolve) => setImmediate(resolve));

		const line = JSON.parse(lines[0]);
		expect(line).toMatchObject({
			msg: "Error while advancing ocgcore",
			isTimeout: false,
			err: error.stack,
			error: {
				name: "Error",
				message: "worker crashed",
				stack: error.stack,
				cause: { message: "lua panic" },
			},
		});
	});

	it("keeps a non-error value in the context and the logger stack in err", async () => {
		const stream = new PassThrough();
		const lines = captureLines(stream);
		const logger = Pino.create("json", stream);

		logger.error("Lookup failed", { error: "not found" });
		await new Promise((resolve) => setImmediate(resolve));

		const line = JSON.parse(lines[0]);
		expect(line.error).toBe("not found");
		expect(line.err).toContain("Error: Lookup failed");
	});

	it("serializes an error passed in a warn context", async () => {
		const stream = new PassThrough();
		const lines = captureLines(stream);
		const logger = Pino.create("json", stream);

		logger.warn("Retrying", { error: new Error("timeout") });
		await new Promise((resolve) => setImmediate(resolve));

		expect(JSON.parse(lines[0]).error).toMatchObject({ name: "Error", message: "timeout" });
	});
});

describe("parseLogFormat", () => {
	it("returns json only for the json value", () => {
		expect(parseLogFormat("json")).toBe("json");
		expect(parseLogFormat(" JSON ")).toBe("json");
	});

	it("keeps the pretty format when unset or unknown", () => {
		expect(parseLogFormat(undefined)).toBe("pretty");
		expect(parseLogFormat("text")).toBe("pretty");
	});

	describe("log level", () => {
		it("drops debug lines when the level is info", async () => {
			const stream = new PassThrough();
			const lines = captureLines(stream);
			const logger = Pino.create("json", stream, "info");

			logger.debug("noise");
			logger.info("kept");
			await new Promise((resolve) => setImmediate(resolve));

			expect(lines.map((line) => JSON.parse(line).msg)).toEqual(["kept"]);
		});

		it("parses a known level and falls back to info", () => {
			expect(parseLogLevel("debug")).toBe("debug");
			expect(parseLogLevel(" WARN ")).toBe("warn");
			expect(parseLogLevel(undefined)).toBe("info");
			expect(parseLogLevel("verbose")).toBe("info");
		});
	});
});
