import fs from "fs";
import { z } from "zod";

import { WindbotBotlistRepository } from "../domain/WindbotBotlistRepository";
import { WindbotData } from "../domain/WindbotData";

// Every AI join command rides "<token>,ai#<id>" through the CTOS_JOIN_GAME
// utf16[20] "pass" field (see RuleMappings.ts). Reserve 4 chars for
// "<token>," (covers up to 3-char format tokens like "jtp") + 3 chars for the
// literal "ai#", leaving id.length <= 20 - 4 - 3 = 13 for the bot id.
const MAX_BOT_ID_LENGTH = 13;
// A player name travels in a utf16[20] field.
const MAX_BOT_NAME_LENGTH = 20;

const CatalogBotSchema = z.object({
	id: z.string().min(1).max(MAX_BOT_ID_LENGTH),
	name: z.object({ en: z.string().min(1).max(MAX_BOT_NAME_LENGTH) }),
	deck: z.string().min(1),
	format: z.string().min(1),
	queue: z.boolean(),
	listed: z.boolean(),
});

const CatalogSchema = z.object({ bots: z.array(CatalogBotSchema).min(1) });

/**
 * The bots of the catalog the resources publish (`bots/catalog.json` of
 * evolution-assets). It is read once, when the server starts: a missing or
 * malformed catalog stops the boot.
 */
export class CatalogBotlistRepository implements WindbotBotlistRepository {
	private readonly bots: WindbotData[];

	public constructor(filePath: string) {
		let parsed: unknown;
		try {
			parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
		} catch (error) {
			throw new Error(
				`Cannot read the bot catalog at ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
		const result = CatalogSchema.safeParse(parsed);
		if (!result.success) {
			throw new Error(`Invalid bot catalog at ${filePath}: ${result.error.message}`);
		}

		this.bots = result.data.bots.map((bot) => ({
			id: bot.id,
			name: bot.name.en,
			deck: bot.deck,
			format: bot.format,
			queue: bot.queue,
			...(bot.listed ? {} : { hidden: true }),
		}));

		const seen = new Set<string>();
		for (const bot of this.bots) {
			const key = bot.id.toLowerCase();
			if (seen.has(key)) {
				throw new Error(`Invalid bot catalog at ${filePath}: bot id "${bot.id}" is repeated`);
			}
			seen.add(key);
		}
	}

	public findAll(): WindbotData[] {
		return this.bots;
	}

	public findById(id: string): WindbotData | null {
		const lower = id.toLowerCase();
		return this.bots.find((bot) => bot.id.toLowerCase() === lower) ?? null;
	}

	public queueBots(format: string): WindbotData[] {
		return this.bots.filter((bot) => bot.format === format && bot.queue === true);
	}

	public pickRandom(format?: string): WindbotData | null {
		const pool =
			format !== undefined
				? this.queueBots(format)
				: this.bots.filter((bot) => bot.hidden !== true);
		if (pool.length === 0) {
			return null;
		}
		return pool[Math.floor(Math.random() * pool.length)];
	}
}
