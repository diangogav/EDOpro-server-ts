import { EventBus } from "@shared/event-bus/EventBus";
import { AppConfig, PluginDeps, ServerPlugin } from "@shared/plugin/ServerPlugin";

import { ReplayArchiver } from "./application/ReplayArchiver";
import { ArchivedMatchPostgresRepository } from "./infrastructure/postgres/ArchivedMatchPostgresRepository";
import { R2ReplayObjectStore } from "./infrastructure/R2ReplayObjectStore";

// Needs the bucket settings and, for the row, the Postgres connection that only
// exists when ranking is enabled.
function isConfigured(config: AppConfig): boolean {
	const archive = config.replayArchive;

	return (
		archive.enabled &&
		config.ranking.enabled &&
		archive.endpoint !== "" &&
		archive.bucket !== "" &&
		archive.accessKeyId !== "" &&
		archive.secretAccessKey !== ""
	);
}

const plugin: ServerPlugin = {
	name: "replay-archive",
	enabled: isConfigured,
	register: (bus: EventBus, deps: PluginDeps) => {
		const archive = deps.config.replayArchive;
		bus.subscribe(
			ReplayArchiver.ListenTo,
			new ReplayArchiver(
				deps.logger,
				new R2ReplayObjectStore(archive),
				new ArchivedMatchPostgresRepository(),
				archive.formats,
			),
		);
	},
};

export default plugin;
