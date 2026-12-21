const MAX_CAUSE_DEPTH = 5;

type ErrorLike = {
	name?: unknown;
	message: string;
	stack?: unknown;
	cause?: unknown;
};

/**
 * True for Error instances and for plain objects shaped like one (an error
 * copied across a worker boundary keeps message and stack but loses its
 * prototype).
 */
export function isErrorLike(value: unknown): value is ErrorLike {
	if (value instanceof Error) {
		return true;
	}
	if (!value || typeof value !== "object") {
		return false;
	}
	const candidate = value as Record<string, unknown>;

	return typeof candidate.message === "string" && typeof candidate.stack === "string";
}

/**
 * Turns an error into a plain object that survives JSON serialization: an
 * Error's name, message and stack are not enumerable, so pino would write it
 * as `{}`. Own enumerable fields (such as `code`) are kept, and the `cause`
 * chain is followed up to a fixed depth. Any other value is returned as is.
 */
export function serializeError(value: unknown, depth = 0): unknown {
	if (!isErrorLike(value)) {
		return value;
	}

	const serialized: Record<string, unknown> = { ...(value as object) };
	serialized.name = typeof value.name === "string" ? value.name : "Error";
	serialized.message = value.message;
	if (typeof value.stack === "string") {
		serialized.stack = value.stack;
	}

	if (value.cause !== undefined) {
		serialized.cause =
			depth < MAX_CAUSE_DEPTH ? serializeError(value.cause, depth + 1) : "[cause chain truncated]";
	}

	return serialized;
}

/**
 * Copies a log context, replacing every top-level error with its serializable
 * form. Non-error values are kept untouched.
 */
export function serializeLogContext(context: Record<string, unknown>): Record<string, unknown> {
	const serialized: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(context)) {
		serialized[key] = serializeError(value);
	}

	return serialized;
}

/**
 * The stack of the error a caller passed in the context (`err` first, then
 * `error`), or undefined when the context holds none.
 */
export function contextErrorStack(context: Record<string, unknown>): string | undefined {
	for (const key of ["err", "error"]) {
		const value = context[key];
		if (isErrorLike(value)) {
			return typeof value.stack === "string" ? value.stack : value.message;
		}
	}

	return undefined;
}
