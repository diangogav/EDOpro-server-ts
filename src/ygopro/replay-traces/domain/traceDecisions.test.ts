import {
	YGOProMsgBase,
	YGOProMsgNewPhase,
	YGOProMsgNewTurn,
	YGOProMsgSelectChain,
	YGOProMsgSelectIdleCmd,
	YGOProMsgWin,
} from "ygopro-msg-encode";

import { ReplayEndReason, ReplayGame, ReplayStep, Table, TableSide } from "./ReplayGame";
import { DecisionLine, ReplayTraceResult, traceDecisions } from "./traceDecisions";

const SELECT_CHAIN = 16;
const SELECT_IDLE_CMD = 11;
const MAIN1 = 0x04;

function side(overrides: Partial<TableSide> = {}): TableSide {
	return {
		lp: 8000,
		hand: [],
		monsters: [null, null, null, null, null, null, null],
		spells: [null, null, null, null, null, null, null, null],
		graveyard: [],
		banished: [],
		deckCount: 35,
		extraCount: 15,
		...overrides,
	};
}

function table(players: [TableSide, TableSide] = [side(), side()]): Table {
	return { players, chain: [] };
}

const message = (msg: YGOProMsgBase): ReplayStep => ({ kind: "message", message: msg });

function prompt(
	player: number,
	identifier = SELECT_CHAIN,
	response = [0xff],
	at: Table = table(),
): ReplayStep {
	const msg =
		identifier === SELECT_IDLE_CMD
			? new YGOProMsgSelectIdleCmd().fromPartial({ player })
			: new YGOProMsgSelectChain().fromPartial({ player });

	return {
		kind: "prompt",
		message: msg,
		raw: new Uint8Array([identifier, player, 0]),
		response: new Uint8Array(response),
		table: at,
	};
}

const end = (reason: ReplayEndReason = "duel-ended", responsesLeft = 0): ReplayStep => ({
	kind: "end",
	reason,
	responsesLeft,
});

function game(steps: ReplayStep[], isTag = false): ReplayGame {
	return {
		isTag,
		players: ["Alice", "Bot"],
		startedAt: new Date("2026-12-25T10:00:00Z"),
		steps: () => steps,
	};
}

const turn = (player: number) => message(new YGOProMsgNewTurn().fromPartial({ player }));
const phase = (value: number) => message(new YGOProMsgNewPhase().fromPartial({ phase: value }));
const win = (player: number) => message(new YGOProMsgWin().fromPartial({ player, type: 1 }));

function decisionsOf(result: ReplayTraceResult, seat: number): DecisionLine[] {
	if (result.status !== "ok") {
		throw new Error(`expected ok, got ${result.status}`);
	}

	return result.seats[seat].lines.filter((line): line is DecisionLine => line.type === "decision");
}

describe("traceDecisions", () => {
	it("writes one decision per recorded response, in order, with the prompt that asked for it", () => {
		const result = traceDecisions(
			game([
				turn(0),
				phase(MAIN1),
				prompt(0, SELECT_IDLE_CMD, [7, 0, 0, 0]),
				prompt(0),
				win(0),
				end(),
			]),
			{ duel: 1 },
		);

		const decisions = decisionsOf(result, 0);
		expect(decisions.map((line) => [line.seq, line.prompt])).toEqual([
			[1, "SelectIdleCmd"],
			[2, "SelectChain"],
		]);
		expect(decisions[0].promptBytes).toBe(Buffer.from([SELECT_IDLE_CMD, 0, 0]).toString("base64"));
		expect(decisions[0].responses).toEqual([
			{ ctos: "Response", bytes: Buffer.from([7, 0, 0, 0]).toString("base64") },
		]);
	});

	it("attributes each decision to the seat that answered it", () => {
		const result = traceDecisions(game([turn(0), prompt(0), prompt(1), prompt(1), win(1), end()]), {
			duel: 1,
		});

		expect(decisionsOf(result, 0)).toHaveLength(1);
		expect(decisionsOf(result, 1).map((line) => line.seq)).toEqual([1, 2]);
	});

	it("fills turn, turn player, phase and life points from the deciding seat's point of view", () => {
		const at = table([side({ lp: 6000 }), side({ lp: 7500 })]);
		const result = traceDecisions(
			game([turn(0), turn(1), phase(MAIN1), prompt(0, SELECT_CHAIN, [0xff], at), win(0), end()]),
			{ duel: 2 },
		);

		expect(decisionsOf(result, 0)[0]).toMatchObject({
			duel: 2,
			turn: 2,
			turnPlayer: 1,
			phase: "Main1",
			lp: [6000, 7500],
		});
	});

	it("shows the seat its own hand and hides the opponent's face-down cards", () => {
		const at = table([
			side({ hand: [{ code: 111, position: 0xa, sequence: 0 }] }),
			side({
				hand: [{ code: 222, position: 0xa, sequence: 0 }],
				spells: [
					{ code: 333, position: 0xa, sequence: 0 },
					{ code: 444, position: 0x1, sequence: 1 },
					null,
				],
			}),
		]);
		const result = traceDecisions(
			game([turn(0), prompt(0, SELECT_CHAIN, [0xff], at), win(0), end()]),
			{
				duel: 1,
			},
		);

		const { state } = decisionsOf(result, 0)[0];
		expect(state.bot.hand).toEqual([111]);
		expect(state.opponent.hand).toEqual([0]);
		expect(state.opponent.spells.map((card) => card?.id ?? null)).toEqual([0, 444, null]);
	});

	it("ends each seat's log with its result when the core declares a winner", () => {
		const result = traceDecisions(game([turn(0), prompt(0), win(1), end()]), { duel: 1 });

		expect(result).toMatchObject({ status: "ok", winner: 1 });
		if (result.status !== "ok") return;
		expect(result.seats[0].lines.at(-1)).toEqual({ type: "duel_end", duel: 1, result: "lose" });
		expect(result.seats[1].lines.at(-1)).toEqual({ type: "duel_end", duel: 1, result: "win" });
		expect(result.seats[0].lines[0]).toEqual({
			type: "duel_start",
			duel: 1,
			bot: "Alice",
			deck: "",
			time: "2026-12-25T10:00:00.000Z",
		});
	});

	it("keeps a game that ended outside the core (surrender, timeout) without a result line", () => {
		const result = traceDecisions(game([turn(0), prompt(0), end("responses-exhausted")]), {
			duel: 1,
			expectedWinner: 1,
		});

		expect(result).toMatchObject({ status: "ok", winner: null });
		if (result.status !== "ok") return;
		expect(result.seats[0].lines.map((line) => line.type)).toEqual(["duel_start", "decision"]);
	});

	it("reports a retry when the core rejects a recorded answer", () => {
		const result = traceDecisions(game([turn(0), prompt(0), end("retry", 3)]), { duel: 1 });

		expect(result).toEqual({ status: "desync", reason: "retry", atResponse: 1 });
	});

	it("reports answers left over when the duel ends before using them", () => {
		const result = traceDecisions(game([turn(0), prompt(0), win(0), end("duel-ended", 2)]), {
			duel: 1,
		});

		expect(result).toEqual({ status: "desync", reason: "responses-left", atResponse: 1 });
	});

	it("reports answers left over when the core keeps asking after the first win", () => {
		const result = traceDecisions(game([turn(0), prompt(0), win(0), prompt(1), end()]), {
			duel: 1,
		});

		expect(result).toEqual({ status: "desync", reason: "responses-left", atResponse: 1 });
	});

	it("reports a winner mismatch when the replayed winner is not the recorded one", () => {
		const result = traceDecisions(game([turn(0), prompt(0), win(0), end()]), {
			duel: 1,
			expectedWinner: 1,
		});

		expect(result).toEqual({ status: "desync", reason: "winner-mismatch", atResponse: 1 });
	});

	it("refuses tag duels", () => {
		expect(traceDecisions(game([], true), { duel: 1 })).toEqual({
			status: "unsupported",
			reason: "tag",
		});
	});

	it("writes decision lines with the fields of WindBot's decision log", () => {
		const result = traceDecisions(game([turn(0), prompt(0), win(0), end()]), { duel: 1 });

		const [line] = decisionsOf(result, 0);
		expect(Object.keys(line).sort()).toEqual(
			[
				"type",
				"duel",
				"seq",
				"turn",
				"turnPlayer",
				"phase",
				"lp",
				"prompt",
				"promptBytes",
				"responses",
				"state",
			].sort(),
		);
		expect(Object.keys(line.state).sort()).toEqual(["bot", "chain", "opponent"]);
		expect(Object.keys(line.state.bot).sort()).toEqual(
			[
				"hand",
				"handCount",
				"monsters",
				"spells",
				"graveyard",
				"banished",
				"deckCount",
				"extraCount",
			].sort(),
		);
	});
});
