import { ReplayEngine } from "../domain/ReplayEngine";
import { ReplayTraceResult, traceDecisions } from "../domain/traceDecisions";

export interface ReplayDecisionTracesInput {
	yrp: Uint8Array;
	/** Card pool of the room the game was played in (`standard`, `extended`, `rush`). */
	pool: string;
	/** Duel player recorded as the winner, when known. */
	expectedWinner?: number;
	/** Game of the match, from 1. */
	duel?: number;
}

/** Turns one recorded game into a WindBot-format decision log per seat. */
export class ReplayDecisionTraces {
	public constructor(private readonly engine: ReplayEngine) {}

	public async run(input: ReplayDecisionTracesInput): Promise<ReplayTraceResult> {
		const game = await this.engine.open(input.yrp, input.pool);

		return traceDecisions(game, { duel: input.duel ?? 1, expectedWinner: input.expectedWinner });
	}
}
