/**
 * A room code packs the room options of a command into one token: "~" and six
 * base62 characters (35 bits). It lets a client send options that would not
 * fit the 20 characters of the join pass as plain tokens. The code stands for
 * a list of plain tokens and the server expands it before anything else reads
 * the command, so a room made from a code is the same room as one made from
 * those tokens. The schema is in docs/join-commands.md ("Room codes").
 */

const CODE_PREFIX = "~";
const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const CODE_PATTERN = /^~[0-9a-zA-Z]{6}$/;

const SCHEMA_VERSION = 0;

// Format numbers are append-only: never reorder or reuse one, or a code made
// earlier opens another format.
const FORMAT_TOKENS = [
	"toot",
	"oo",
	"genesys",
	"edison",
	"goat",
	"jtp",
	"jtp-2007-03",
	"rush",
] as const;
const PRERELEASE_TOKENS: Readonly<Record<string, string>> = { toot: "pre", oo: "ocgpre" };

const BEST_OF = [1, 3, 5, 7] as const;
/** Minutes of each time value; null is the room's default (no token). */
const TIME_MINUTES: ReadonlyArray<number | null> = [null, 0, 1, 3, 5, 15];
const LP_STEP = 500;
const DEFAULT_LP = 8000;
const DEFAULT_HAND = 5;
const DEFAULT_DRAW = 1;
const HIGHEST_MASTER_RULE = 5;

const MODE_SINGLE = 0;
const MODE_MATCH = 1;
const MODE_TAG = 2;

const FLAG_CASUAL = 0b10000;
const FLAG_PRERELEASE = 0b01000;
const FLAG_NO_CHECK_DECK = 0b00100;
const FLAG_NO_SHUFFLE = 0b00010;
const FLAG_TCG_SEGOC = 0b00001;

/** Field widths in bits, most significant first. */
const FIELD_BITS = {
	version: 2,
	mode: 2,
	bestOf: 2,
	format: 5,
	lp: 7,
	time: 3,
	masterRule: 3,
	hand: 3,
	draw: 3,
	flags: 5,
} as const;

type Field = keyof typeof FIELD_BITS;
type Fields = Record<Field, number>;

/**
 * The plain tokens a room code stands for, in the order the client builds them:
 * mode, best of, LP, time, Master Rule, hand, draw, format, nc, ns, tcgsegoc,
 * casual. Null for a token that is not a code, a code of another version, or a
 * field value outside the schema.
 */
export function decodeRoomCode(token: string): string[] | null {
	if (!CODE_PATTERN.test(token)) {
		return null;
	}
	const fields = unpack(token.slice(CODE_PREFIX.length));
	if (fields.version !== SCHEMA_VERSION) {
		return null;
	}
	const format = FORMAT_TOKENS[fields.format];
	const time = TIME_MINUTES[fields.time];
	if (fields.mode > MODE_TAG || format === undefined || time === undefined) {
		return null;
	}
	if (fields.masterRule > HIGHEST_MASTER_RULE) {
		return null;
	}

	const tokens: string[] = [];
	if (fields.mode === MODE_MATCH) {
		tokens.push("m");
	}
	if (fields.mode === MODE_TAG) {
		tokens.push("t");
	}
	const bestOf = BEST_OF[fields.bestOf];
	const defaultBestOf = fields.mode === MODE_MATCH ? 3 : 1;
	if (fields.mode !== MODE_SINGLE && bestOf !== defaultBestOf) {
		tokens.push(`bo${bestOf}`);
	}
	const lp = fields.lp * LP_STEP;
	if (lp !== DEFAULT_LP) {
		tokens.push(`lp${lp}`);
	}
	if (time !== null) {
		tokens.push(`tm${time}`);
	}
	if (fields.masterRule !== 0) {
		tokens.push(`mr${fields.masterRule}`);
	}
	if (fields.hand + 1 !== DEFAULT_HAND) {
		tokens.push(`st${fields.hand + 1}`);
	}
	if (fields.draw + 1 !== DEFAULT_DRAW) {
		tokens.push(`dr${fields.draw + 1}`);
	}

	const prerelease = PRERELEASE_TOKENS[format];
	tokens.push(fields.flags & FLAG_PRERELEASE && prerelease !== undefined ? prerelease : format);
	if (fields.flags & FLAG_NO_CHECK_DECK) {
		tokens.push("nc");
	}
	if (fields.flags & FLAG_NO_SHUFFLE) {
		tokens.push("ns");
	}
	if (fields.flags & FLAG_TCG_SEGOC) {
		tokens.push("tcgsegoc");
	}
	if (fields.flags & FLAG_CASUAL) {
		tokens.push("casual");
	}

	return tokens;
}

/**
 * The command with each valid room code replaced in place by its tokens. Any
 * other token, an invalid code included, stays as it is, so the rule parser
 * ignores it like any unknown token.
 */
export function expandRoomCodes(command: string): string {
	if (!command.includes(CODE_PREFIX)) {
		return command;
	}

	return command
		.split(",")
		.map((token) => {
			const tokens = decodeRoomCode(token.trim());
			return tokens === null ? token : tokens.join(",");
		})
		.join(",");
}

/**
 * The join pass with the room codes of its command (the part before the first
 * "#") expanded; the rest of the pass is kept byte for byte.
 */
export function expandRoomCodesInPass(pass: string): string {
	const hashAt = pass.indexOf("#");
	if (hashAt === -1) {
		return expandRoomCodes(pass);
	}

	return expandRoomCodes(pass.slice(0, hashAt)) + pass.slice(hashAt);
}

function unpack(digits: string): Fields {
	let value = 0;
	for (const digit of digits) {
		value = value * BASE62.length + BASE62.indexOf(digit);
	}

	const fields = {} as Fields;
	const order = Object.keys(FIELD_BITS) as Field[];
	for (const field of [...order].reverse()) {
		const size = 2 ** FIELD_BITS[field];
		fields[field] = value % size;
		value = Math.floor(value / size);
	}
	// 62^6 is larger than 2^35: whatever is left over the top field is a bad code.
	if (value !== 0) {
		fields.version = -1;
	}

	return fields;
}
