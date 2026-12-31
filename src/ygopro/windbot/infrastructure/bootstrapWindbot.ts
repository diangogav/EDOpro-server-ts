import { YGOPRO_PROTOCOL_VERSION } from "../../ygopro/protocol-version";
import { WindbotModule } from "../application/WindbotModule";
import { WindbotTokenStore } from "../domain/WindbotTokenStore";
import { WindbotConfigEnabled } from "./WindbotConfig";
import { CatalogBotlistRepository } from "./CatalogBotlistRepository";
import { HttpWindBotProvider } from "./HttpWindBotProvider";

// Wires windbot's concrete adapters and inits the module, so the composition
// root never has to know about them.
export function bootstrapWindbot(
	config: WindbotConfigEnabled,
	serverPort: number,
	resourcesDir: string,
): WindbotModule {
	const repo = new CatalogBotlistRepository(`${resourcesDir}/windbot/catalog.json`);
	const tokenStore = new WindbotTokenStore();
	const provider = new HttpWindBotProvider({
		endpoint: config.endpoint,
		myIp: config.myIp,
		serverPort,
		version: YGOPRO_PROTOCOL_VERSION,
	});

	WindbotModule.init({ enabled: true, repo, tokenStore, provider });

	return WindbotModule.getInstance();
}
