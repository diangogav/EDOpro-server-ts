import { DomainEventSubscriber } from "@shared/event-bus/EventBus";
import { Logger } from "@shared/logger/domain/Logger";
import { GameOverDomainEvent } from "@shared/room/domain/match/domain/domain-events/GameOverDomainEvent";

import { ArchivedGame, ArchivedSeat } from "../domain/ArchivedMatch";
import { ArchivedMatchRepository } from "../domain/ArchivedMatchRepository";
import { acceptsFormat } from "../domain/acceptsFormat";
import { ReplayObjectStore } from "../domain/ReplayObjectStore";
import { evrpKey, matchFolder, yrpKey } from "../domain/replayKeys";

const YRP_CONTENT_TYPE = "application/octet-stream";
const EVRP_CONTENT_TYPE = "application/gzip";

/**
 * Keeps the replays of a finished match: uploads the files first and writes the row last,
 * so a row always points to objects that exist. A failure is logged and dropped: it never
 * reaches the match, which already ended.
 */
export class ReplayArchiver implements DomainEventSubscriber<GameOverDomainEvent> {
	public static readonly ListenTo = GameOverDomainEvent.DOMAIN_EVENT;

	public constructor(
		private readonly logger: Logger,
		private readonly store: ReplayObjectStore,
		private readonly repository: ArchivedMatchRepository,
		private readonly formats: readonly string[],
	) {
		this.logger = logger.child({ file: "ReplayArchiver" });
	}

	public async handle(event: GameOverDomainEvent): Promise<void> {
		const { data } = event;
		const replay = data.replay;
		if (!replay || !acceptsFormat(this.formats, data.banListName)) {
			return;
		}
		const files = replay.games.filter((game) => game.yrp !== null);
		if (files.length === 0 && !replay.evrp) {
			return;
		}

		const startedAt = Date.now();
		try {
			const folder = matchFolder(data.matchId, data.date);
			const yrpKeys: string[] = [];
			let totalBytes = 0;
			for (const [index, game] of replay.games.entries()) {
				if (!game.yrp) continue;
				const key = yrpKey(folder, index + 1);
				await this.store.put(key, game.yrp, YRP_CONTENT_TYPE);
				yrpKeys.push(key);
				totalBytes += game.yrp.byteLength;
			}
			let evrp: string | null = null;
			if (replay.evrp) {
				evrp = evrpKey(folder);
				await this.store.put(evrp, replay.evrp, EVRP_CONTENT_TYPE);
				totalBytes += replay.evrp.byteLength;
			}

			const winnerTeams = new Set(
				data.players.filter((player) => player.winner).map((player) => player.team),
			);
			const players: ArchivedSeat[] = replay.seats.map((seat) => ({
				...seat,
				winner: winnerTeams.has(seat.team),
			}));
			const games: ArchivedGame[] = replay.games.map((game) => ({
				winPosition: game.winPosition ?? -1,
				winReason: game.winReason ?? -1,
				startedAt: game.startedAt.toISOString(),
				endedAt: game.endedAt?.toISOString() ?? null,
			}));

			await this.repository.save({
				matchId: data.matchId,
				roomId: String(data.roomId),
				banListName: data.banListName,
				ranked: data.ranked,
				bestOf: data.bestOf,
				hasBot: replay.seats.some((seat) => seat.isBot),
				players,
				games,
				yrpKeys,
				evrpKey: evrp,
				totalBytes,
			});

			this.logger.info("Replay archived", {
				matchId: data.matchId,
				bytes: totalBytes,
				durationMs: Date.now() - startedAt,
			});
		} catch (error) {
			this.logger.error("Replay archive failed", {
				matchId: data.matchId,
				error: error instanceof Error ? error.message : String(error),
			});
		}
	}
}
