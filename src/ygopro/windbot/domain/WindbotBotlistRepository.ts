import { WindbotData } from "./WindbotData";

export interface WindbotBotlistRepository {
	findAll(): WindbotData[];
	/** The bot with this id, compared without case. */
	findById(id: string): WindbotData | null;
	/** The bots that fill the ranked queue of a format, in catalog order. */
	queueBots(format: string): WindbotData[];
	/**
	 * No format → visible bots only (hidden excluded).
	 * With a format → one of that format's queue bots, hidden or not: hiding a
	 * bot from the generic pool must not also hide it from its own format.
	 * Empty pool → null.
	 */
	pickRandom(format?: string): WindbotData | null;
}
