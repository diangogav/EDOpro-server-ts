import { MatchReplayCapture } from "@shared/room/domain/match/domain/MatchReplayCapture";
import { Team } from "@shared/room/Team";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { GameOverDomainEventMother } from "@test-support/mothers/player/GameOverDomainEventMother";
import { PlayerMother } from "@test-support/mothers/player/PlayerMother";

import { ArchivedMatch } from "../domain/ArchivedMatch";
import { ReplayArchiver } from "./ReplayArchiver";

const MATCH_ID = "0b6f8a3e-2c1d-4e5f-9a7b-1c2d3e4f5a6b";
const ENDED = new Date("2026-12-24T15:04:05Z");

function capture(overrides?: Partial<MatchReplayCapture>): MatchReplayCapture {
	return {
		games: [
			{
				yrp: new Uint8Array([1, 2, 3]),
				winPosition: 0,
				winReason: 1,
				startedAt: new Date("2026-12-24T14:40:00Z"),
				endedAt: new Date("2026-12-24T14:52:00Z"),
			},
			{
				yrp: new Uint8Array([4, 5]),
				winPosition: 0,
				winReason: 2,
				startedAt: new Date("2026-12-24T14:53:00Z"),
				endedAt: ENDED,
			},
		],
		evrp: Buffer.from([9, 9, 9, 9]),
		seats: [
			{ userId: "user-1", team: Team.PLAYER, position: 0, isBot: false },
			{ userId: null, team: Team.OPPONENT, position: 1, isBot: true },
		],
		...overrides,
	};
}

function gameOver(replay: MatchReplayCapture | undefined, banListName = "Goat") {
	return GameOverDomainEventMother.create({
		matchId: MATCH_ID,
		roomId: 4321,
		date: ENDED,
		bestOf: 3,
		ranked: false,
		banListName,
		players: [
			{ ...PlayerMother.create({ team: Team.PLAYER }).toPresentation(), winner: true },
			{ ...PlayerMother.create({ team: Team.OPPONENT }).toPresentation(), winner: false },
		],
		replay,
	});
}

function setup(formats: string[] = [], putError?: Error) {
	const puts: Array<{ key: string; bytes: number; contentType: string }> = [];
	const saved: ArchivedMatch[] = [];
	const logger = new LoggerMock();
	const errorSpy = jest.spyOn(logger, "error");
	const store = {
		put: jest.fn(async (key: string, body: Uint8Array, contentType: string) => {
			if (putError) throw putError;
			puts.push({ key, bytes: body.byteLength, contentType });
		}),
	};
	const repository = { save: jest.fn(async (match: ArchivedMatch) => void saved.push(match)) };
	const archiver = new ReplayArchiver(logger, store, repository, formats);

	return { archiver, puts, saved, store, repository, errorSpy };
}

describe("ReplayArchiver", () => {
	it("uploads one yrp per game and the match evrp under a folder keyed by day and match id", async () => {
		const { archiver, puts } = setup();

		await archiver.handle(gameOver(capture()));

		expect(puts).toEqual([
			{
				key: `replays/2026/12/24/${MATCH_ID}/game-1.yrp`,
				bytes: 3,
				contentType: "application/octet-stream",
			},
			{
				key: `replays/2026/12/24/${MATCH_ID}/game-2.yrp`,
				bytes: 2,
				contentType: "application/octet-stream",
			},
			{
				key: `replays/2026/12/24/${MATCH_ID}/match.evrp`,
				bytes: 4,
				contentType: "application/gzip",
			},
		]);
	});

	it("writes the row after the uploads, with account ids, the bot flag and each seat's result", async () => {
		const { archiver, saved, store, repository } = setup();

		await archiver.handle(gameOver(capture()));

		expect(repository.save.mock.invocationCallOrder[0]).toBeGreaterThan(
			store.put.mock.invocationCallOrder.at(-1) ?? Infinity,
		);
		expect(saved).toEqual([
			{
				matchId: MATCH_ID,
				roomId: "4321",
				banListName: "Goat",
				ranked: false,
				bestOf: 3,
				hasBot: true,
				players: [
					{ userId: "user-1", team: Team.PLAYER, position: 0, isBot: false, winner: true },
					{ userId: null, team: Team.OPPONENT, position: 1, isBot: true, winner: false },
				],
				games: [
					{
						winPosition: 0,
						winReason: 1,
						startedAt: "2026-12-24T14:40:00.000Z",
						endedAt: "2026-12-24T14:52:00.000Z",
					},
					{
						winPosition: 0,
						winReason: 2,
						startedAt: "2026-12-24T14:53:00.000Z",
						endedAt: "2026-12-24T15:04:05.000Z",
					},
				],
				yrpKeys: [
					`replays/2026/12/24/${MATCH_ID}/game-1.yrp`,
					`replays/2026/12/24/${MATCH_ID}/game-2.yrp`,
				],
				evrpKey: `replays/2026/12/24/${MATCH_ID}/match.evrp`,
				totalBytes: 9,
			},
		]);
	});

	it("skips a game whose yrp could not be built", async () => {
		const replay = capture();
		replay.games[0] = { ...replay.games[0], yrp: null };
		const { archiver, saved } = setup();

		await archiver.handle(gameOver(replay));

		expect(saved[0]?.yrpKeys).toEqual([`replays/2026/12/24/${MATCH_ID}/game-2.yrp`]);
		expect(saved[0]?.games).toHaveLength(2);
	});

	it("ignores a match without replays", async () => {
		const { archiver, store, repository } = setup();

		await archiver.handle(gameOver(undefined));

		expect(store.put).not.toHaveBeenCalled();
		expect(repository.save).not.toHaveBeenCalled();
	});

	it("keeps only the configured formats, ignoring case", async () => {
		const { archiver, saved } = setup(["goat", "Edison"]);

		await archiver.handle(gameOver(capture(), "TCG"));
		await archiver.handle(gameOver(capture(), "GOAT"));

		expect(saved.map((match) => match.banListName)).toEqual(["GOAT"]);
	});

	it("logs a failed upload and writes no row", async () => {
		const { archiver, repository, errorSpy } = setup([], new Error("R2 PUT failed with 403"));

		await expect(archiver.handle(gameOver(capture()))).resolves.toBeUndefined();

		expect(repository.save).not.toHaveBeenCalled();
		expect(errorSpy).toHaveBeenCalledWith("Replay archive failed", {
			matchId: MATCH_ID,
			error: "R2 PUT failed with 403",
		});
	});
});
