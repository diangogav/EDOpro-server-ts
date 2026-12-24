import { EventBus } from "@shared/event-bus/EventBus";
import { AppConfig, PluginDeps } from "@shared/plugin/ServerPlugin";
import { GameOverDomainEvent } from "@shared/room/domain/match/domain/domain-events/GameOverDomainEvent";
import { LoggerMock } from "@test-support/mocks/logger/LoggerMock";
import { expectServerPluginContract } from "@test-support/plugin/expectServerPluginContract";

import plugin from "./index";

const ARCHIVE = {
	enabled: true,
	formats: [],
	endpoint: "https://account.r2.cloudflarestorage.com",
	bucket: "evolution-replays",
	accessKeyId: "key",
	secretAccessKey: "secret",
};

function makeConfig(overrides: Partial<typeof ARCHIVE> = {}, rankingEnabled = true): AppConfig {
	return {
		ranking: { enabled: rankingEnabled },
		replayArchive: { ...ARCHIVE, ...overrides },
	} as unknown as AppConfig;
}

describe("replay-archive plugin", () => {
	it("conforms to the ServerPlugin contract", () => {
		expectServerPluginContract(plugin);
	});

	it("is enabled when the switch is on, ranking is on and the bucket is configured", () => {
		expect(plugin.enabled(makeConfig())).toBe(true);
	});

	it("is disabled when the switch is off", () => {
		expect(plugin.enabled(makeConfig({ enabled: false }))).toBe(false);
	});

	it("is disabled without the Postgres connection that ranking opens", () => {
		expect(plugin.enabled(makeConfig({}, false))).toBe(false);
	});

	it.each([
		"endpoint",
		"bucket",
		"accessKeyId",
		"secretAccessKey",
	] as const)("is disabled when %s is missing", (field) => {
		expect(plugin.enabled(makeConfig({ [field]: "" }))).toBe(false);
	});

	it("subscribes to GAME_OVER on register", () => {
		const bus = { subscribe: jest.fn() } as unknown as EventBus;
		const deps: PluginDeps = { logger: new LoggerMock(), config: makeConfig() };

		plugin.register(bus, deps);

		expect(bus.subscribe).toHaveBeenCalledWith(GameOverDomainEvent.DOMAIN_EVENT, expect.anything());
	});
});
