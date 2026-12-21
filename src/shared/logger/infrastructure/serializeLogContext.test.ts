import { contextErrorStack, serializeError, serializeLogContext } from "./serializeLogContext";

describe("serializeError", () => {
	it("keeps the name, message and stack of an Error", () => {
		const error = new TypeError("bad value");

		expect(serializeError(error)).toEqual({
			name: "TypeError",
			message: "bad value",
			stack: error.stack,
		});
	});

	it("keeps the own fields of an Error", () => {
		const error = Object.assign(new Error("refused"), { code: "ECONNREFUSED" });

		expect(serializeError(error)).toMatchObject({ code: "ECONNREFUSED", message: "refused" });
	});

	it("follows the cause chain", () => {
		const error = new Error("outer", { cause: new Error("inner", { cause: "root reason" }) });

		expect(serializeError(error)).toMatchObject({
			message: "outer",
			cause: { message: "inner", cause: "root reason" },
		});
	});

	it("stops following a cause chain that loops", () => {
		const error = new Error("loop");
		(error as { cause?: unknown }).cause = error;

		const serialized = JSON.stringify(serializeError(error));

		expect(serialized).toContain("[cause chain truncated]");
	});

	it("serializes an error-shaped plain object", () => {
		const copied = { name: "Error", message: "from worker", stack: "Error: from worker\n    at x" };

		expect(serializeError(copied)).toEqual(copied);
	});

	it("returns non-error values unchanged", () => {
		const value = { message: "no stack here" };

		expect(serializeError("plain text")).toBe("plain text");
		expect(serializeError(42)).toBe(42);
		expect(serializeError(null)).toBeNull();
		expect(serializeError(value)).toBe(value);
	});
});

describe("serializeLogContext", () => {
	it("replaces top-level errors and keeps the other fields", () => {
		const error = new Error("boom");

		const serialized = serializeLogContext({ error, isTimeout: false, reason: "text" });

		expect(serialized).toEqual({
			error: { name: "Error", message: "boom", stack: error.stack },
			isTimeout: false,
			reason: "text",
		});
		expect(JSON.parse(JSON.stringify(serialized)).error.message).toBe("boom");
	});
});

describe("contextErrorStack", () => {
	it("returns the stack of the error under err or error", () => {
		const error = new Error("boom");

		expect(contextErrorStack({ error })).toBe(error.stack);
		expect(contextErrorStack({ err: error })).toBe(error.stack);
	});

	it("returns undefined when the context holds no error", () => {
		expect(contextErrorStack({ error: "text", roomId: 1 })).toBeUndefined();
	});
});
