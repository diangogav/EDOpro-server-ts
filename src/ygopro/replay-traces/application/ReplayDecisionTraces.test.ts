import { mock } from "jest-mock-extended";
import { YGOProMsgWin } from "ygopro-msg-encode";

import { ReplayEngine } from "../domain/ReplayEngine";
import { ReplayGame } from "../domain/ReplayGame";
import { ReplayDecisionTraces } from "./ReplayDecisionTraces";

function wonBy(player: number): ReplayGame {
	return {
		isTag: false,
		players: ["Alice", "Bot"],
		startedAt: new Date("2026-12-25T10:00:00Z"),
		steps: () => [
			{ kind: "message", message: new YGOProMsgWin().fromPartial({ player, type: 1 }) },
			{ kind: "end", reason: "duel-ended", responsesLeft: 0 },
		],
	};
}

describe("ReplayDecisionTraces", () => {
	it("opens the replay with the requested pool", async () => {
		const engine = mock<ReplayEngine>();
		engine.open.mockResolvedValue(wonBy(0));
		const yrp = new Uint8Array([1, 2, 3]);

		await new ReplayDecisionTraces(engine).run({ yrp, pool: "rush" });

		expect(engine.open).toHaveBeenCalledWith(yrp, "rush");
	});

	it("numbers the game 1 unless told otherwise", async () => {
		const engine = mock<ReplayEngine>();
		engine.open.mockResolvedValue(wonBy(0));

		const first = await new ReplayDecisionTraces(engine).run({
			yrp: new Uint8Array(),
			pool: "standard",
		});
		const third = await new ReplayDecisionTraces(engine).run({
			yrp: new Uint8Array(),
			pool: "standard",
			duel: 3,
		});

		expect(first.status === "ok" && first.seats[0].lines[0].duel).toBe(1);
		expect(third.status === "ok" && third.seats[0].lines[0].duel).toBe(3);
	});

	it("checks the replayed winner against the recorded one", async () => {
		const engine = mock<ReplayEngine>();
		engine.open.mockResolvedValue(wonBy(0));

		const result = await new ReplayDecisionTraces(engine).run({
			yrp: new Uint8Array(),
			pool: "standard",
			expectedWinner: 1,
		});

		expect(result).toMatchObject({ status: "desync", reason: "winner-mismatch" });
	});
});
