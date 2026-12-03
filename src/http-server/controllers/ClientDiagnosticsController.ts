import { Request, Response } from "express";
import { z } from "zod";

import { Logger } from "@shared/logger/domain/Logger";

const MAX_MESSAGE = 500;
const MAX_STACK = 2000;
const MAX_SHORT = 80;

const text = (max: number) => z.string().transform((value) => value.slice(0, max));

/**
 * What the client reports: an error it could not handle, or a duel step that
 * took too long to start. Every field is cut to a fixed size, so one report
 * stays one bounded log line.
 */
export const ClientDiagnosticSchema = z.object({
	kind: z.enum(["error", "stall"]),
	message: text(MAX_MESSAGE),
	stack: text(MAX_STACK).optional(),
	/** The duel step in progress, e.g. "select-announce-card". */
	state: text(MAX_SHORT).optional(),
	/** The last game message the client received, e.g. "MSG_ANNOUNCE_CARD". */
	lastMessage: text(MAX_SHORT).optional(),
	/** How long the step had been waiting, in milliseconds. */
	waitedMs: z.number().int().nonnegative().max(86_400_000).optional(),
	player: text(MAX_SHORT).optional(),
	room: text(MAX_SHORT).optional(),
	clientVersion: text(MAX_SHORT).optional(),
	userAgent: text(MAX_SHORT * 3).optional(),
});

/**
 * POST /api/client-diagnostics — writes a report from the player client into
 * the server log, next to the duel it happened in. The client keeps nothing:
 * without this, a prompt that never opened leaves no trace beyond the server's
 * response timeout. Nothing is stored and nothing is answered back.
 */
export class ClientDiagnosticsController {
	public constructor(private readonly logger: Logger) {}

	public run(req: Request, res: Response): void {
		const validation = ClientDiagnosticSchema.safeParse(req.body);
		if (!validation.success) {
			res.status(400).json({ success: false });
			return;
		}

		const { message, ...context } = validation.data;
		this.logger.warn(`Client diagnostic: ${message}`, { ...context, ip: req.ip });
		res.status(204).end();
	}
}
