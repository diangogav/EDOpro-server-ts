export type WindbotData = {
	/**
	 * The bot's fixed identifier in the catalog: what a join command names
	 * ("gt,ai#AdvFenn") and what a reserved duel stores. Never shown to a player.
	 */
	id: string;
	/** The player name the bot joins the room with. */
	name: string;
	deck: string;
	dialog?: string;
	/**
	 * Excludes this bot from the GENERIC random pool (pickRandom() called with
	 * no format) only. A hidden bot stays reachable by its id (findById).
	 */
	hidden?: boolean;
	deckcode?: string;
	/** The format the bot's deck is legal in (e.g. "jtp", "tcg", "edison"). */
	format?: string;
	/**
	 * Whether the bot fills the ranked queue of its format. These are also the
	 * bots a format-scoped random join (pickRandom(format)) draws from.
	 */
	queue?: boolean;
};
