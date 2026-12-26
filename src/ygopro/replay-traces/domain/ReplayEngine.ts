import { ReplayGame } from "./ReplayGame";

/** Rebuilds a recorded game on the rules engine, with the scripts of one card pool. */
export interface ReplayEngine {
	open(yrp: Uint8Array, pool: string): Promise<ReplayGame>;
}
