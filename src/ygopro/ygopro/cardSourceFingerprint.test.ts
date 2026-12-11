import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cardSourceFingerprint } from "./cardSourceFingerprint";

describe("cardSourceFingerprint", () => {
	let dir: string;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "card-source-fingerprint-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("returns the same digest while the cdb files are unchanged", async () => {
		fs.writeFileSync(path.join(dir, "cards.cdb"), "one");

		expect((await cardSourceFingerprint([dir])).equals(await cardSourceFingerprint([dir]))).toBe(
			true,
		);
	});

	it("changes when a cdb changes", async () => {
		fs.writeFileSync(path.join(dir, "cards.cdb"), "one");
		const before = await cardSourceFingerprint([dir]);

		fs.writeFileSync(path.join(dir, "cards.cdb"), "two");

		expect((await cardSourceFingerprint([dir])).equals(before)).toBe(false);
	});

	it("ignores files that are not cdb", async () => {
		fs.writeFileSync(path.join(dir, "cards.cdb"), "one");
		const before = await cardSourceFingerprint([dir]);

		fs.writeFileSync(path.join(dir, "lflist.conf"), "!2026.10 TCG");

		expect((await cardSourceFingerprint([dir])).equals(before)).toBe(true);
	});

	it("changes when the ocgcore wasm changes", async () => {
		fs.writeFileSync(path.join(dir, "cards.cdb"), "one");
		const wasm = path.join(dir, "ocgcore.wasm");
		fs.writeFileSync(wasm, "a");
		const before = await cardSourceFingerprint([dir], wasm);

		fs.writeFileSync(wasm, "b");

		expect((await cardSourceFingerprint([dir], wasm)).equals(before)).toBe(false);
	});

	it("accepts a missing ocgcore wasm", async () => {
		fs.writeFileSync(path.join(dir, "cards.cdb"), "one");

		await expect(
			cardSourceFingerprint([dir], path.join(dir, "missing.wasm")),
		).resolves.toBeInstanceOf(Buffer);
	});
});
