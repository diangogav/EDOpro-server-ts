import {
	decodeRoomCode,
	expandRoomCodes,
	expandRoomCodesInPass,
} from "@ygopro/room/domain/roomCode";

// Shared with the client's encoder tests: change both sides together.
const FIXTURES: ReadonlyArray<[string, string]> = [
	["~2Z94E8", "m,lp4000,tm3,edison,casual"],
	["~2VO557", "m,toot,tcgsegoc,casual"],
	["~008NPV", "toot,nc,ns,tcgsegoc,casual"],
	["~008NU5", "st6,pre,tcgsegoc,casual"],
	["~4LlHUc", "t,tm0,mr1,goat,casual"],
];

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const WIDTHS = [2, 2, 2, 5, 7, 3, 3, 3, 3, 5];

/** Packs field values (version first) into a code, to build codes the fixtures do not cover. */
function code(values: number[]): string {
	let value = 0;
	values.forEach((field, index) => {
		value = value * 2 ** WIDTHS[index] + field;
	});
	let digits = "";
	while (value > 0) {
		digits = BASE62[value % 62] + digits;
		value = Math.floor(value / 62);
	}

	return `~${digits.padStart(6, "0")}`;
}

// Single TCG best of 1, 8000 LP, default time, format Master Rule, hand 5, draw 1, no flags.
const PLAIN = [0, 0, 0, 0, 16, 0, 0, 4, 0, 0];
const withField = (index: number, value: number) =>
	PLAIN.map((field, at) => (at === index ? value : field));

describe("decodeRoomCode", () => {
	it.each(FIXTURES)("decodes %s into %s", (roomCode, tokens) => {
		expect(decodeRoomCode(roomCode)?.join(",")).toBe(tokens);
	});

	it("leaves out the tokens of default values", () => {
		expect(decodeRoomCode(code(PLAIN))).toEqual(["toot"]);
		expect(decodeRoomCode(code([0, 1, 1, 3, 16, 0, 0, 4, 0, 0]))).toEqual(["m", "edison"]);
		expect(decodeRoomCode(code([0, 1, 2, 3, 16, 0, 0, 4, 0, 0]))).toEqual(["m", "bo5", "edison"]);
	});

	it("writes the prerelease token in place of the TCG or OCG format", () => {
		expect(decodeRoomCode(code(withField(9, 0b01000)))).toEqual(["pre"]);
		expect(decodeRoomCode(code([0, 0, 0, 1, 16, 0, 0, 4, 0, 0b01000]))).toEqual(["ocgpre"]);
		expect(decodeRoomCode(code([0, 0, 0, 3, 16, 0, 0, 4, 0, 0b01000]))).toEqual(["edison"]);
	});

	it.each([
		["a wrong length", "~2Z94E"],
		["a character outside base62", "~2Z94E-"],
		["no prefix", "2Z94E8x"],
		["an unknown version", code(withField(0, 1))],
		["mode 3", code(withField(1, 3))],
		["a format number not in the table", code(withField(3, 8))],
		["a time value past the presets", code(withField(5, 6))],
		["Master Rule 6", code(withField(6, 6))],
		["a value above 35 bits", "~ZZZZZZ"],
	])("returns null for %s", (_, roomCode) => {
		expect(decodeRoomCode(roomCode)).toBeNull();
	});
});

describe("expandRoomCodes", () => {
	it("expands a code next to other tokens and keeps their order", () => {
		expect(expandRoomCodes("~2VO557,mmabc12")).toBe("m,toot,tcgsegoc,casual,mmabc12");
		expect(expandRoomCodes("lf2026.7,~2Z94E8")).toBe("lf2026.7,m,lp4000,tm3,edison,casual");
	});

	it("leaves a command without a code unchanged", () => {
		expect(expandRoomCodes("m,toot,casual")).toBe("m,toot,casual");
	});

	it("keeps an invalid code as it is", () => {
		expect(expandRoomCodes("~bad,edison")).toBe("~bad,edison");
	});
});

describe("expandRoomCodesInPass", () => {
	it("expands only the command and keeps the password as sent", () => {
		expect(expandRoomCodesInPass("~2VO557#Ab~2VO557")).toBe("m,toot,tcgsegoc,casual#Ab~2VO557");
	});

	it("expands a pass without a password", () => {
		expect(expandRoomCodesInPass("~2Z94E8")).toBe("m,lp4000,tm3,edison,casual");
	});
});
