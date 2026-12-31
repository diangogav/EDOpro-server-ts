import { ygoproBanListCatalog } from "../../ban-list/domain/YGOProBanListCatalog";
import { ruleMappingsLogger } from "./ruleMappingsLogger";
import { GameMode } from "ygopro-msg-encode";
import { HostInfo } from "./host-info/HostInfo";
import { DEFAULT_POOL, EXTENDED_POOL, RUSH_POOL } from "src/ygopro/ygopro/PoolSelection";

interface RuleMappings {
	[key: string]: {
		get: (value?: string) => Partial<HostInfo>;
		validate: (value: string) => boolean;
	};
}

function extractNumberFromCommand(input: string): number | null {
	const match = input.match(/-?\d+(\.\d+)?/);

	return match ? parseFloat(match[0]) : null;
}

// Tracked per alias so a missing alias warns once instead of
// re-logging the same, already-known miss on every room creation that uses
// it. (Module state, so this is "once per alias per module instance" — Jest
// gives each test FILE a fresh module registry, so this caps repeats to once
// per alias per file; a long-running server process gets true
// once-per-alias-per-process.)
const aliasesWarnedAsMissing = new Set<string>();

/**
 * Shared resolver for the "look up a format's banlist alias, default to
 * `fallback` if it's not loaded" pattern. A miss logs a warning (once per
 * alias — see aliasesWarnedAsMissing) instead of silently mislabeling the
 * room with whichever list sits at `fallback` (index 0 by default).
 */
function resolveAliasIndex(alias: string, fallback = 0): number {
	const index = ygoproBanListCatalog().findIndexByAlias(alias);
	if (index === -1) {
		if (!aliasesWarnedAsMissing.has(alias)) {
			aliasesWarnedAsMissing.add(alias);
			ruleMappingsLogger().warn(
				`RuleMappings: banlist alias "${alias}" has no matching banlist loaded — falling back to index ${fallback}. The room will be labeled with whatever list sits there.`,
			);
		}
		return fallback;
	}
	return index;
}

export const ruleMappings: RuleMappings = {
	m: {
		get: () => ({ mode: GameMode.MATCH, start_lp: 8000, best_of: 3 }),
		validate: (value) => value === "m" || value === "match",
	},
	t: {
		get: () => ({ mode: GameMode.TAG, start_lp: 16000, best_of: 1 }),
		validate: (value) => value === "t" || value === "tag",
	},
};

export const priorityRuleMappings: RuleMappings = {
	bo: {
		get: (value: string) => {
			const best_of = extractNumberFromCommand(value.toString());

			if (best_of === null || best_of < 1) {
				return {
					mode: GameMode.MATCH,
					best_of: 3,
				};
			}

			if (best_of % 2 === 0) {
				return {
					mode: GameMode.MATCH,
					best_of: best_of + 1,
				};
			}

			return {
				best_of,
				mode: GameMode.MATCH,
			};
		},
		validate: (value) => {
			const regex = /^bo\d+$/;

			return regex.test(value);
		},
	},
	lp: {
		get: (value: string) => {
			const lps = extractNumberFromCommand(value);

			if (lps === null) {
				return {
					start_lp: 8000,
				};
			}

			if (lps <= 0) {
				return {
					start_lp: 1,
				};
			}

			if (lps >= 99999) {
				return {
					start_lp: 99999,
				};
			}

			return {
				start_lp: lps,
			};
		},
		validate: (value) => {
			const regex = /^lp\d+$/;

			return regex.test(value);
		},
	},

	tm: {
		get: (value: string) => {
			const time = extractNumberFromCommand(value);
			if (time === null) {
				return {
					time_limit: 450,
				};
			}

			if (time >= 1 && time <= 60) {
				return {
					time_limit: time * 60,
				};
			}

			if (time >= 999) {
				return {
					time_limit: 999,
				};
			}

			return {
				time_limit: time,
			};
		},
		validate: (value) => {
			const regex = /^(tm|time)\d+$/;

			return regex.test(value);
		},
	},

	mr: {
		get: (value: string) => {
			const duel_rule = extractNumberFromCommand(value);

			if (duel_rule && duel_rule > 0 && duel_rule <= 5) {
				return {
					duel_rule,
				};
			}

			return {};
		},
		validate: (value) => {
			const regex = /^(mr|duelrule)\d+$/;

			return regex.test(value);
		},
	},

	ot: {
		get: () => ({ rule: 5 }),
		validate: (value) => {
			return value === "ot" || value === "tcg";
		},
	},
	// OCG with TCG and OCG cards allowed
	otto: {
		get: () => ({ rule: 5, lflist: ygoproBanListCatalog().getFirstOCGIndex() }),
		validate: (value) => {
			return value === "otto";
		},
	},
	// TCG with TCG and OCG cards allowed. "tt" is the short alias used by the
	// matchmaking room factory, whose join string must fit the utf16[20] wire
	// field (token <= 3 chars — see MatchmakingRoomFactory).
	toot: {
		get: () => {
			return {
				rule: 5,
				lflist: ygoproBanListCatalog().getNewestTCGIndex(),
			};
		},
		validate: (value) => {
			return value === "toot" || value === "tt";
		},
	},

	ns: {
		get: () => {
			return {
				no_shuffle_deck: 1,
			};
		},
		validate: (value) => {
			return value === "ns" || value === "noshuffle";
		},
	},

	tcgsegoc: {
		get: () => {
			return {
				tcg_segoc_nonpublic: 1,
			};
		},
		validate: (value) => {
			return value === "tcgsegoc";
		},
	},

	goat2005: {
		get: () => {
			return {
				goat_2005: 1,
			};
		},
		validate: (value) => {
			return value === "goat2005";
		},
	},

	nc: {
		get: () => {
			return {
				no_check_deck: 1,
			};
		},
		validate: (value) => {
			return value === "nc" || value === "nocheck";
		},
	},

	dr: {
		get: (value: string) => {
			const count = extractNumberFromCommand(value);

			if (count === null) {
				return {
					draw_count: 1,
				};
			}

			if (count > 35) {
				return {
					draw_count: 35,
				};
			}

			if (count <= 0) {
				return {
					draw_count: 1,
				};
			}

			return {
				draw_count: count,
			};
		},
		validate: (value) => {
			const regex = /^(dr|draw)\d+$/;

			return regex.test(value);
		},
	},

	st: {
		get: (value: string) => {
			const count = extractNumberFromCommand(value);

			if (count === null) {
				return {
					start_hand: 5,
				};
			}

			if (count > 40) {
				return {
					start_hand: 40,
				};
			}

			if (count <= 0) {
				return {
					start_hand: 5,
				};
			}

			return {
				start_hand: count,
			};
		},
		validate: (value) => {
			const regex = /^(st|start)\d+$/;

			return regex.test(value);
		},
	},

	to: {
		get: () => {
			return {
				rule: 1,
				lflist: ygoproBanListCatalog().getNewestTCGIndex(),
			};
		},
		validate: (value) => {
			return value === "to" || value === "tcgonly" || value === "tor";
		},
	},

	lf: {
		get: (value: string) => {
			const match = value.match(/^(?:lf|lflist)(.+)$/i);
			if (!match) return { lflist: -1 };

			const query = match[1];

			const numericIndex = parseInt(query, 10);
			if (!isNaN(numericIndex) && numericIndex.toString() === query) {
				return { lflist: numericIndex - 1 };
			}

			const aliasIndex = ygoproBanListCatalog().findIndexByAlias(query);

			if (aliasIndex !== -1) {
				return { lflist: aliasIndex };
			}

			return { lflist: 0 };
		},
		validate: (value) => {
			const regex = /^(lf|lflist)(.+)$/i;

			return regex.test(value);
		},
	},

	nf: {
		get: () => {
			return {
				lflist: -1,
			};
		},
		validate: (value) => {
			return value === "nf" || value === "nolflist";
		},
	},

	oor: {
		get: () => {
			return {
				rule: 0,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
			};
		},
		validate: (value) => {
			return value === "oor" || value === "oo" || value === "ocgonly";
		},
	},

	or: {
		get: () => {
			return {
				rule: 5,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
			};
		},
		validate: (value) => {
			return value === "or";
		},
	},

	tr: {
		get: () => {
			return {
				rule: 5,
				lflist: ygoproBanListCatalog().getNewestTCGIndex(),
			};
		},
		validate: (value) => {
			return value === "tr";
		},
	},

	oomr: {
		get: () => {
			return {
				rule: 0,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
				mode: GameMode.MATCH,
				best_of: 3,
			};
		},
		validate: (value) => {
			return value === "oomr";
		},
	},

	omr: {
		get: () => {
			return {
				rule: 5,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
				mode: GameMode.MATCH,
				best_of: 3,
			};
		},
		validate: (value) => {
			return value === "omr";
		},
	},

	tomr: {
		get: () => {
			return {
				rule: 1,
				lflist: ygoproBanListCatalog().getNewestTCGIndex(),
				mode: GameMode.MATCH,
				best_of: 3,
			};
		},
		validate: (value) => {
			return value === "tomr";
		},
	},

	tmr: {
		get: () => {
			return {
				rule: 5,
				lflist: ygoproBanListCatalog().getNewestTCGIndex(),
				mode: GameMode.MATCH,
				best_of: 3,
			};
		},
		validate: (value) => {
			return value === "tmr";
		},
	},
};

// Shared payload for the "edison" / "ed" entries below (see comment on "ed").
// Kept as one function so the two aliases can never drift apart.
const edisonRuleSet = () => ({
	rule: 5,
	lflist: resolveAliasIndex("edison"),
	duel_rule: 1,
	time_limit: 450,
});

// Goat Format (TCG, April 2005 list, pool to 2005-08-17): master rule 1 plus the
// fork core's Goat 2005 rulings (DUEL_GOAT_2005), see docs/join-commands.md.
const goatRuleSet = () => ({
	rule: 5,
	lflist: resolveAliasIndex("goat"),
	duel_rule: 1,
	goat_2005: 1,
	time_limit: 450,
});

// Chronicles plays by the Goat rules with its own list.
const chroniclesRuleSet = () => ({
	...goatRuleSet(),
	lflist: resolveAliasIndex("chronicles"),
});

const GENESYS_DEFAULT_MAX_DECK_POINTS = 100;

// Shared by "genesys"/"g" (optionally with a point cap) and "gm" so the single
// and the best-of-3 rooms can never drift apart.
const genesysRuleSet = (maxDeckPoints: number = GENESYS_DEFAULT_MAX_DECK_POINTS) => {
	const genesysIndex = ygoproBanListCatalog().findIndexByAlias("genesys");
	if (genesysIndex === -1) {
		throw new Error("Genesys ban list is not loaded");
	}

	return {
		rule: 1,
		lflist: genesysIndex,
		duel_rule: 5,
		max_deck_points: maxDeckPoints,
		time_limit: 450,
	};
};

export const formatRuleMappings: RuleMappings = {
	goat: {
		get: goatRuleSet,
		validate: (value) => {
			return value === "goat";
		},
	},
	// "gt" is the short alias of "goat" for AI join passwords (same 20-char
	// ceiling as "ed" below).
	gt: {
		get: goatRuleSet,
		validate: (value) => {
			return value === "gt";
		},
	},
	// "gtm" is "goat" + best-of-3 match: the matchmaking MATCH token for the goat
	// queue, kept to 3 chars for the utf16[20] wire field (see MatchmakingRoomFactory).
	gtm: {
		get: () => ({
			...goatRuleSet(),
			mode: GameMode.MATCH,
			best_of: 3,
		}),
		validate: (value) => {
			return value === "gtm";
		},
	},
	chronicles: {
		get: chroniclesRuleSet,
		validate: (value) => {
			return value === "chronicles";
		},
	},
	edison: {
		get: edisonRuleSet,
		validate: (value) => {
			return value === "edison";
		},
	},
	// "ed" is the short alias of "edison". AI duel join passwords ride the
	// CTOS_JOIN_GAME utf16[20] "pass" field as "<format-token>,ai#<botlist-name>",
	// which silently truncates past 20 chars — see aiOpponents.ts (evolution-card-game).
	// With the current short bot names, "edison,ai#Blackwing" (19) and even
	// "edison,ai#Lightsworn" (20) DO fit under that ceiling. "ed" is a
	// deliberate safety margin, not a hard requirement — "edison,ai#Lightsworn"
	// sits exactly at the 20-char limit, leaving zero room for a longer bot
	// name added later.
	ed: {
		get: edisonRuleSet,
		validate: (value) => {
			return value === "ed";
		},
	},
	// "edm" is "edison" + best-of-3 match. Kept to 3 chars because it is the
	// matchmaking MATCH token for the edison queue, whose join string must fit
	// the utf16[20] wire field (token <= 3 chars — see MatchmakingRoomFactory).
	// Spreads the shared edison payload so the two can never drift apart.
	edm: {
		get: () => ({
			...edisonRuleSet(),
			mode: GameMode.MATCH,
			best_of: 3,
		}),
		validate: (value) => {
			return value === "edm";
		},
	},
	tengu: {
		get: () => {
			return {
				rule: 5,
				lflist: resolveAliasIndex("tengu"),
				duel_rule: 2,
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "tengu";
		},
	},
	md: {
		get: () => {
			return {
				rule: 5,
				lflist: resolveAliasIndex("md"),
				duel_rule: 5,
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "md";
		},
	},
	jtp: {
		get: () => {
			return {
				rule: 5,
				lflist: resolveAliasIndex("jtp"),
				duel_rule: 1,
			};
		},
		validate: (value) => {
			return value === "jtp";
		},
	},
	"jtp-2007-03": {
		get: () => {
			return {
				rule: 5,
				lflist: resolveAliasIndex("adv2007-03"),
				duel_rule: 1,
			};
		},
		validate: (value) => {
			return value === "jtp-2007-03";
		},
	},
	// "jtp" + best-of-3 match. Kept to 2 chars because it is the matchmaking
	// MATCH token for the jtp queue, whose join string must fit the utf16[20]
	// wire field (token <= 3 chars — see MatchmakingRoomFactory).
	jm: {
		get: () => {
			return {
				rule: 5,
				lflist: resolveAliasIndex("jtp"),
				duel_rule: 1,
				mode: GameMode.MATCH,
				best_of: 3,
			};
		},
		validate: (value) => {
			return value === "jm";
		},
	},
	genesys: {
		get: (value: string) => genesysRuleSet(extractNumberFromCommand(value) ?? undefined),
		validate: (value) => {
			const regex = /^genesys\d+$/;
			const shorcutRegex = /^g\d+$/;

			return value === "genesys" || value === "g" || shorcutRegex.test(value) || regex.test(value);
		},
	},
	// "gm" is "genesys" + best-of-3 match at the default point cap. Kept to 2
	// chars because it is the matchmaking MATCH token for the genesys queue (token
	// <= 3 chars — see MatchmakingRoomFactory). It cannot collide with the
	// "g<points>" shortcut, which only accepts digits after the "g".
	gm: {
		get: () => ({
			...genesysRuleSet(),
			mode: GameMode.MATCH,
			best_of: 3,
		}),
		validate: (value) => {
			return value === "gm";
		},
	},
	rush: {
		get: () => {
			const index = ygoproBanListCatalog().findIndexByAlias("rush");
			return {
				rule: 5,
				lflist: index !== -1 ? index : 2,
				// Must be 5. RDRule.lua disables both Extra Monster Zones, and under
				// duel_rule 4 those are the only zones an Extra Deck monster may enter
				// without a Link — which Rush does not have — so Fusion Summons become
				// impossible. Lower rules would allow the summon but leave the Pendulum
				// Zones open at S/T 6-7, outside the mask.
				duel_rule: 5,
				// Rush deals 4; RDRule.lua tops the turn player up to 5 during the
				// Draw Phase via EFFECT_DRAW_COUNT.
				start_hand: 4,
			};
		},
		validate: (value) => {
			return value === "rush";
		},
	},
	rushpre: {
		get: () => {
			const index = ygoproBanListCatalog().findIndexByAlias("rush");
			return {
				rule: 5,
				lflist: index !== -1 ? index : 2,
				duel_rule: 4,
			};
		},
		validate: (value) => {
			return value === "rushpre";
		},
	},
	world: {
		get: () => {
			const index = ygoproBanListCatalog().findIndexByAlias("world");
			return {
				rule: 5,
				lflist: index !== -1 ? index : 5,
				duel_rule: 4,
			};
		},
		validate: (value) => {
			return value === "world";
		},
	},
	pre: {
		get: () => {
			return {
				rule: 5,
				duel_rule: 5,
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "pre";
		},
	},
	ocg: {
		get: () => {
			return {
				rule: 0,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "ocg";
		},
	},
	tcgpre: {
		get: () => {
			return {
				rule: 1,
				duel_rule: 5,
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "tcgpre";
		},
	},
	ocgpre: {
		get: () => {
			return {
				rule: 0,
				duel_rule: 5,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "ocgpre";
		},
	},
	// "tcgart" is byte-identical to "tcgpre" (rule-equivalent) but kept as a
	// SEPARATE token on purpose: room identity is the raw command string (see
	// docs/join-commands.md §4 and the pairing-join semantics), so "tcgart"
	// and "tcgpre" are two distinct pairing pools even though they resolve to
	// the same ruleset. Merging them into one alias would silently change
	// which strangers end up paired together.
	tcgart: {
		get: () => {
			return {
				rule: 1,
				duel_rule: 5,
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "tcgart";
		},
	},
	// Same rationale as "tcgart" above, for the OCG side: "ocgart" is
	// rule-equivalent to "ocgpre" but intentionally a separate token/pairing pool.
	ocgart: {
		get: () => {
			return {
				rule: 0,
				duel_rule: 5,
				lflist: ygoproBanListCatalog().getFirstOCGIndex(),
				time_limit: 450,
			};
		},
		validate: (value) => {
			return value === "ocgart";
		},
	},
};

/**
 * True when the lowercased token matches at least one validate() across the
 * three tiers (mode / format / priority). Used by the pairing-join predicate
 * to decide whether every token in a join command is a known rule token —
 * "casual" is intentionally NOT covered here, it is a separate
 * league token handled directly by YGOProRoom.create.
 */
export function isRecognizedToken(token: string): boolean {
	const normalized = token.toLowerCase();
	return (
		Object.values(ruleMappings).some((mapping) => mapping.validate(normalized)) ||
		Object.values(formatRuleMappings).some((mapping) => mapping.validate(normalized)) ||
		Object.values(priorityRuleMappings).some((mapping) => mapping.validate(normalized))
	);
}

/**
 * Card pool per format token. A token absent from this map plays out of the
 * standard pool.
 *
 * The prerelease and art tokens widen the standard pool; `rush` replaces it,
 * since OCG cards are absent from that format rather than banned. `rushpre` is
 * the prerelease token, not the Rush one, so it stays on extended.
 */
const formatCardPools = new Map<string, string>([
	["pre", EXTENDED_POOL],
	["tcgpre", EXTENDED_POOL],
	["ocgpre", EXTENDED_POOL],
	["tcgart", EXTENDED_POOL],
	["ocgart", EXTENDED_POOL],
	["rushpre", EXTENDED_POOL],
	["rush", RUSH_POOL],
]);

/** First option declaring a pool wins, so the result never depends on map order. */
export function resolveCardPool(options: string[]): string {
	for (const option of options) {
		const pool = formatCardPools.get(option.toLowerCase());
		if (pool !== undefined) {
			return pool;
		}
	}
	return DEFAULT_POOL;
}
