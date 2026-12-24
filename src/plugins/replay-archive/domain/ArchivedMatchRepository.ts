import { ArchivedMatch } from "./ArchivedMatch";

export interface ArchivedMatchRepository {
	save(match: ArchivedMatch): Promise<void>;
}
