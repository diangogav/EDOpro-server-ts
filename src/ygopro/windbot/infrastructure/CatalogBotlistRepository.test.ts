import fs from "fs";
import os from "os";
import path from "path";

import { CatalogBotlistRepository } from "./CatalogBotlistRepository";

const tmpDir = os.tmpdir();

type CatalogBot = {
	id: string;
	name: { en: string; es: string };
	archetype: string;
	deck: string;
	format: string;
	queue: boolean;
	listed: boolean;
	looks: Record<string, unknown>;
};

function bot(overrides: Partial<CatalogBot> = {}): CatalogBot {
	return {
		id: "AdvFenn",
		name: { en: "Water Beatdown", es: "Agua de golpeo" },
		archetype: "water-beatdown",
		deck: "AdvFenn",
		format: "goat",
		queue: true,
		listed: false,
		looks: { default: {} },
		...overrides,
	};
}

function writeCatalog(content: unknown): string {
	const filePath = path.join(
		tmpDir,
		`catalog-${Date.now()}-${Math.random().toString(36).slice(2)}.json`,
	);
	fs.writeFileSync(filePath, typeof content === "string" ? content : JSON.stringify(content));
	return filePath;
}

const CATALOG = {
	version: 1,
	bots: [
		bot(),
		bot({
			id: "AdvCeniza",
			name: { en: "Fire Burn", es: "Quemadura de Fuego" },
			deck: "AdvCeniza",
			queue: false,
		}),
		bot({
			id: "Salamangreat",
			name: { en: "Salamangreat", es: "Salamangreat" },
			deck: "Salamangreat",
			format: "tcg",
			listed: true,
		}),
	],
};

describe("CatalogBotlistRepository", () => {
	const files: string[] = [];
	const load = (content: unknown): CatalogBotlistRepository => {
		const file = writeCatalog(content);
		files.push(file);
		return new CatalogBotlistRepository(file);
	};

	afterAll(() => {
		for (const file of files) {
			fs.rmSync(file, { force: true });
		}
	});

	it("gives each bot its id, the English name as its player name, its deck and its format", () => {
		const repo = load(CATALOG);

		expect(repo.findAll()).toEqual([
			{
				id: "AdvFenn",
				name: "Water Beatdown",
				deck: "AdvFenn",
				format: "goat",
				queue: true,
				hidden: true,
			},
			{
				id: "AdvCeniza",
				name: "Fire Burn",
				deck: "AdvCeniza",
				format: "goat",
				queue: false,
				hidden: true,
			},
			{
				id: "Salamangreat",
				name: "Salamangreat",
				deck: "Salamangreat",
				format: "tcg",
				queue: true,
			},
		]);
	});

	it("finds a bot by its id without regard to case, never by its player name", () => {
		const repo = load(CATALOG);

		expect(repo.findById("advfenn")?.id).toBe("AdvFenn");
		expect(repo.findById("Water Beatdown")).toBeNull();
		expect(repo.findById("Nobody")).toBeNull();
	});

	it("lists the queue bots of a format only", () => {
		const repo = load(CATALOG);

		expect(repo.queueBots("goat").map((entry) => entry.id)).toEqual(["AdvFenn"]);
		expect(repo.queueBots("edison")).toEqual([]);
	});

	it("draws a format's random bot from its queue bots, hidden or not", () => {
		const repo = load(CATALOG);

		for (let i = 0; i < 20; i++) {
			expect(repo.pickRandom("goat")?.id).toBe("AdvFenn");
		}
		expect(repo.pickRandom("edison")).toBeNull();
	});

	it("draws the generic random bot from the listed bots only", () => {
		const repo = load(CATALOG);

		for (let i = 0; i < 20; i++) {
			expect(repo.pickRandom()?.id).toBe("Salamangreat");
		}
	});

	it("stops with the path when the catalog file is missing", () => {
		const missing = path.join(tmpDir, "no-such-catalog.json");

		expect(() => new CatalogBotlistRepository(missing)).toThrow(
			/Cannot read the bot catalog at .*no-such-catalog\.json/,
		);
	});

	it("stops when the catalog is not JSON", () => {
		expect(() => load("{ not json")).toThrow(/Cannot read the bot catalog/);
	});

	it("stops when a bot has no format", () => {
		const { format: _format, ...withoutFormat } = bot();

		expect(() => load({ bots: [withoutFormat] })).toThrow(/Invalid bot catalog/);
	});

	it("stops when the catalog has no bots", () => {
		expect(() => load({ bots: [] })).toThrow(/Invalid bot catalog/);
	});

	it("stops when an id is longer than 13 characters", () => {
		expect(() => load({ bots: [bot({ id: "AdvLongerThan13" })] })).toThrow(/Invalid bot catalog/);
	});

	it("stops when a player name is longer than 20 characters", () => {
		expect(() => load({ bots: [bot({ name: { en: "A name of twenty-one!", es: "x" } })] })).toThrow(
			/Invalid bot catalog/,
		);
	});

	it("stops when two bots share an id, whatever the case", () => {
		expect(() => load({ bots: [bot(), bot({ id: "advfenn" })] })).toThrow(
			/bot id "advfenn" is repeated/,
		);
	});
});
