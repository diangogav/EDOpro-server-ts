import { Request, Response } from "express";
import { z } from "zod";

import { Logger } from "@shared/logger/domain/Logger";

const MAX_ID = 64;
const MAX_SHORT = 80;

const text = (max: number) => z.string().transform((value) => value.slice(0, max));

/**
 * The first steps of a new player in the client, each sent once per browser:
 * opening the app, creating an account, saving a deck, entering a room or the
 * queue, starting a duel and finishing one. Every field is cut to a fixed size, so one step stays one
 * bounded log line.
 */
export const ClientFunnelStepSchema = z.object({
	step: z.enum([
		"first_visit",
		"signed_up",
		"deck_saved",
		"duel_attempt",
		"duel_started",
		"duel_finished",
	]),
	/** A random id the browser keeps, so the steps of one visitor can be joined. */
	visitorId: text(MAX_ID),
	/** The account, when the player is signed in. */
	userId: text(MAX_ID).optional(),
	clientVersion: text(MAX_SHORT).optional(),
	/** "web" or "android". */
	platform: text(MAX_SHORT).optional(),
});

/**
 * POST /api/client-funnel — writes one step of a new player's way to their
 * first duel into the server log, so drop-off between signing up and dueling
 * can be measured next to the duels themselves. Nothing is stored and nothing
 * is answered back.
 */
export class ClientFunnelController {
	public constructor(private readonly logger: Logger) {}

	public run(req: Request, res: Response): void {
		const validation = ClientFunnelStepSchema.safeParse(req.body);
		if (!validation.success) {
			res.status(400).json({ success: false });
			return;
		}

		const { step, ...context } = validation.data;
		this.logger.info(`Client funnel: ${step}`, context);
		res.status(204).end();
	}
}
