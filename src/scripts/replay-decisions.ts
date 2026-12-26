import "reflect-metadata";

import * as fs from "fs/promises";
import * as path from "path";

import LoggerFactory from "@shared/logger/infrastructure/LoggerFactory";
import { ReplayDecisionTraces } from "@ygopro/replay-traces/application/ReplayDecisionTraces";
import { KoishiReplayEngine } from "@ygopro/replay-traces/infrastructure/KoishiReplayEngine";
import { YGOProResourceLoader } from "@ygopro/ygopro/YGOProResourceLoader";

/**
 * Replays one `.yrp` on the core and writes the decision log of each seat in the
 * format WindBot writes (`seat-<duel player>.jsonl`), for the bot lab to read.
 *
 * Usage (locally after `pnpm build`; inside the server image drop the `dist/` prefix):
 *   node dist/src/scripts/replay-decisions.js --pool standard [--winner 0|1] [--duel 1] \
 *     --out <dir> <file.yrp>
 *
 * The pool is the card pool of the room the game was played in. `--winner` is the
 * duel player recorded as the winner (0 went first). Exit codes: 0 traced,
 * 2 the replay no longer matches the scripts (nothing written), 3 tag duel (not supported).
 */

interface Options {
	pool: string;
	out: string;
	file: string;
	winner?: number;
	duel?: number;
}

function parseOptions(argv: string[]): Options {
	const values = new Map<string, string>();
	const files: string[] = [];
	for (let index = 0; index < argv.length; index++) {
		const argument = argv[index];
		if (argument.startsWith("--")) {
			values.set(argument.slice(2), argv[++index] ?? "");
		} else {
			files.push(argument);
		}
	}
	const pool = values.get("pool");
	const out = values.get("out");
	if (!pool || !out || files.length !== 1) {
		throw new Error(
			"Usage: replay-decisions --pool <pool> [--winner <0|1>] [--duel <n>] --out <dir> <file.yrp>",
		);
	}
	const number = (key: string) => (values.has(key) ? Number(values.get(key)) : undefined);

	return { pool, out, file: files[0], winner: number("winner"), duel: number("duel") };
}

async function main(): Promise<number> {
	const logger = LoggerFactory.getLogger();
	const options = parseOptions(process.argv.slice(2));
	const loader = YGOProResourceLoader.get();
	const traces = new ReplayDecisionTraces(
		new KoishiReplayEngine({
			getOcgcoreWasmBinary: () => loader.getOcgcoreWasmBinary(),
			getPoolScriptPaths: (pool) => loader.getPoolScriptPaths(pool),
			getPoolCardReader: (pool) => loader.getPoolCardReader(pool),
			extraScriptPaths: loader.extraScriptPaths,
		}),
	);

	const result = await traces.run({
		yrp: new Uint8Array(await fs.readFile(options.file)),
		pool: options.pool,
		expectedWinner: options.winner,
		duel: options.duel,
	});
	if (result.status === "desync") {
		logger.info(`replay-decisions: desync (${result.reason}) at response ${result.atResponse}`);
		return 2;
	}
	if (result.status === "unsupported") {
		logger.info(`replay-decisions: unsupported (${result.reason})`);
		return 3;
	}

	await fs.mkdir(options.out, { recursive: true });
	for (const seat of result.seats) {
		const lines = seat.lines.map((line) => JSON.stringify(line)).join("\n");
		await fs.writeFile(path.join(options.out, `seat-${seat.position}.jsonl`), `${lines}\n`);
	}
	const decisions = result.seats.map(
		(seat) => seat.lines.filter((line) => line.type === "decision").length,
	);
	logger.info(
		`replay-decisions: ok, winner ${result.winner ?? "none"}, decisions ${decisions.join("/")}`,
	);

	return 0;
}

main()
	.then((code) => process.exit(code))
	.catch((error: Error) => {
		LoggerFactory.getLogger().error(error);
		process.exit(1);
	});
