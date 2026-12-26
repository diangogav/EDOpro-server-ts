import { YGOProMsgNewPhase, YGOProMsgNewTurn, YGOProMsgWin } from "ygopro-msg-encode";

import { ReplayGame } from "./ReplayGame";
import { phaseName, promptName } from "./traceNames";
import { VisibleState, visibleState } from "./visibleState";

export interface DuelStartLine {
	type: "duel_start";
	duel: number;
	bot: string;
	deck: string;
	time: string;
}

/** One answered prompt, in the line format of WindBot's decision log. */
export interface DecisionLine {
	type: "decision";
	duel: number;
	seq: number;
	turn: number;
	/** 0 when it is the deciding seat's own turn. */
	turnPlayer: number;
	phase: string;
	/** The deciding seat's life points first. */
	lp: [number, number];
	prompt: string;
	promptBytes: string;
	responses: Array<{ ctos: "Response"; bytes: string }>;
	state: VisibleState;
}

export interface DuelEndLine {
	type: "duel_end";
	duel: number;
	result: "win" | "lose" | "draw";
}

export type TraceLine = DuelStartLine | DecisionLine | DuelEndLine;

export interface SeatTrace {
	/** Duel player: 0 goes first. */
	position: number;
	name: string;
	lines: TraceLine[];
}

export type DesyncReason = "retry" | "responses-left" | "winner-mismatch";

export type ReplayTraceResult =
	| {
			status: "ok";
			seats: SeatTrace[];
			/** Duel player who won, 2 for a draw, `null` when the game ended outside the core. */
			winner: number | null;
	  }
	| { status: "desync"; reason: DesyncReason; atResponse: number }
	| { status: "unsupported"; reason: "tag" };

export interface TraceOptions {
	/** Number written in every line's `duel` field (game of the match, from 1). */
	duel: number;
	/** Duel player recorded as the winner; checked only when the core declares one. */
	expectedWinner?: number;
}

const DRAW = 2;

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

function resultFor(seat: number, winner: number): DuelEndLine["result"] {
	if (winner === DRAW) {
		return "draw";
	}

	return winner === seat ? "win" : "lose";
}

/**
 * Walks a replayed game and writes, for each duel player, the decision log WindBot
 * would have written in that seat. Refuses the game instead of writing a partial
 * log when the replay stops matching what was recorded.
 */
export function traceDecisions(game: ReplayGame, options: TraceOptions): ReplayTraceResult {
	if (game.isTag) {
		return { status: "unsupported", reason: "tag" };
	}

	const decisions: DecisionLine[][] = [[], []];
	let turn = 0;
	let turnPlayer = 0;
	let phase = "0";
	let answered = 0;
	let winner: number | null = null;

	for (const step of game.steps()) {
		if (step.kind === "message") {
			const { message } = step;
			if (message instanceof YGOProMsgNewTurn) {
				turn++;
				turnPlayer = message.player;
			} else if (message instanceof YGOProMsgNewPhase) {
				phase = phaseName(message.phase);
			} else if (message instanceof YGOProMsgWin && winner === null) {
				winner = message.player;
			}
			continue;
		}

		if (step.kind === "prompt") {
			// The server ends the game at the first win; any later prompt is the core running on.
			if (winner !== null) {
				return { status: "desync", reason: "responses-left", atResponse: answered };
			}
			const seat = step.message.responsePlayer();
			const own = decisions[seat];
			const { players } = step.table;
			own.push({
				type: "decision",
				duel: options.duel,
				seq: own.length + 1,
				turn,
				turnPlayer: turnPlayer === seat ? 0 : 1,
				phase,
				lp: [players[seat].lp, players[1 - seat].lp],
				prompt: promptName(step.raw[0]),
				promptBytes: base64(step.raw),
				responses: [{ ctos: "Response", bytes: base64(step.response) }],
				state: visibleState(step.table, seat),
			});
			answered++;
			continue;
		}

		if (step.reason === "retry") {
			return { status: "desync", reason: "retry", atResponse: answered };
		}
		if (step.reason === "duel-ended" && step.responsesLeft > 0) {
			return { status: "desync", reason: "responses-left", atResponse: answered };
		}
		break;
	}

	if (
		winner !== null &&
		options.expectedWinner !== undefined &&
		winner !== options.expectedWinner
	) {
		return { status: "desync", reason: "winner-mismatch", atResponse: answered };
	}

	const time = game.startedAt.toISOString();
	const seats = [0, 1].map((seat): SeatTrace => {
		const name = game.players[seat] ?? "";
		const lines: TraceLine[] = [
			{ type: "duel_start", duel: options.duel, bot: name, deck: "", time },
			...decisions[seat],
		];
		if (winner !== null) {
			lines.push({ type: "duel_end", duel: options.duel, result: resultFor(seat, winner) });
		}

		return { position: seat, name, lines };
	});

	return { status: "ok", seats, winner };
}
