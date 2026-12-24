import { dataSource } from "../../../../evolution-types/src/data-source";
import { MatchReplayEntity } from "../../../../evolution-types/src/entities/MatchReplayEntity";
import { ArchivedMatch } from "../../domain/ArchivedMatch";
import { ArchivedMatchRepository } from "../../domain/ArchivedMatchRepository";

export class ArchivedMatchPostgresRepository implements ArchivedMatchRepository {
	public async save(match: ArchivedMatch): Promise<void> {
		const repository = dataSource.getRepository(MatchReplayEntity);
		await repository.save(
			repository.create({
				...match,
				serverVersion: null,
			}),
		);
	}
}
