import { parseWindbotConfig } from "../ygopro/windbot/infrastructure/WindbotConfig";

/**
 * Honors any explicit numeric env value — including 0 — and falls back only
 * when the variable is unset or non-numeric. The `Number(...) || default`
 * idiom used elsewhere in this file silently turns an explicit 0 into the
 * default, which matters for knobs where 0 is a meaningful operator choice
 * (e.g. a deny-all rate limit).
 */
function dateFromEnv(value: string | undefined): Date | null {
	if (!value) {
		return null;
	}
	const date = new Date(value);

	return Number.isNaN(date.getTime()) ? null : date;
}

function flagFromEnv(value: string | undefined): boolean {
	const normalized = value?.trim().toLowerCase();

	return normalized === "true" || normalized === "1";
}

function numberFromEnv(value: string | undefined, fallback: number): number {
	if (value === undefined || value === "") {
		return fallback;
	}
	const parsed = Number(value);

	return Number.isNaN(parsed) ? fallback : parsed;
}

export const config = {
	redis: {
		use: process.env.USE_REDIS === "true",
		uri: process.env.REDIS_URI,
	},
	env: process.env.NODE_ENV,
	adminApiKey: process.env.ADMIN_API_KEY,
	postgres: {
		username: process.env.POSTGRES_USER,
		password: process.env.POSTGRES_PASSWORD,
		database: process.env.POSTGRES_DB,
		host: process.env.POSTGRES_HOST ?? "localhost",
		port: process.env.POSTGRES_PORT ? Number(process.env.POSTGRES_PORT) : 5432,
	},
	ranking: {
		enabled: process.env.RANK_ENABLED === "true",
	},
	replayArchive: {
		enabled: flagFromEnv(process.env.REPLAY_ARCHIVE_ENABLED),
		/** Ban list names to keep, case-insensitive; empty keeps every match. */
		formats: (process.env.REPLAY_ARCHIVE_FORMATS ?? "")
			.split(",")
			.map((name) => name.trim())
			.filter((name) => name !== ""),
		endpoint: process.env.R2_REPLAYS_ENDPOINT ?? "",
		bucket: process.env.R2_REPLAYS_BUCKET ?? "",
		accessKeyId: process.env.R2_REPLAYS_ACCESS_KEY_ID ?? "",
		secretAccessKey: process.env.R2_REPLAYS_SECRET_ACCESS_KEY ?? "",
	},
	rankGroups: {
		path: process.env.RANK_GROUPS_PATH ?? "./config/rank-groups.json",
	},
	season: Number(process.env.SEASON),
	allowedOrigins: process.env.ALLOWED_ORIGINS?.split(",") ?? ["*"],
	rateLimit: {
		enabled: process.env.RATE_LIMIT_ENABLED === "true",
		limit: Number(process.env.RATE_LIMIT),
		window: Number(process.env.RATE_LIMIT_WINDOW),
		// Per-IP budget for ygopro socket JOIN attempts. Deliberately separate
		// from limit/window above (a small per-room wrong-password budget):
		// this one must absorb every join a whole NAT'd LAN plus a flapping
		// mobile reconnect can legitimately produce, so it defaults generous.
		join: {
			// 0 is a valid operator choice here (deny every join), so this knob
			// must not fold an explicit 0 into the default.
			limit: numberFromEnv(process.env.RATE_LIMIT_JOIN, 60),
			window: Number(process.env.RATE_LIMIT_JOIN_WINDOW) || 60,
		},
	},
	verifiedAccount: {
		// Accounts created before this instant count as verified without confirming
		// their email (ISO 8601). Unset or invalid means no account is exempt by age.
		cutoff: dateFromEnv(process.env.VERIFIED_ACCOUNT_CUTOFF),
		// VERIFIED_CHAT_REQUIRED: when "true" or "1", guests and unverified
		// accounts cannot write in room chat. Off by default so the rule ships
		// dark and is switched on once the clients tell players how to verify;
		// otherwise their messages would vanish without explanation.
		chatRequired: flagFromEnv(process.env.VERIFIED_CHAT_REQUIRED),
		// VERIFIED_RANKED_REQUIRED: when "true" or "1", unverified accounts cannot
		// play or watch ranked rooms nor enter the ranked queue. Off by default
		// for the same reason as the chat gate: players must first be able to
		// see how to verify.
		rankedRequired: flagFromEnv(process.env.VERIFIED_RANKED_REQUIRED),
	},
	edoproBridge: {
		// Clients of the YGOPro server allowed to sit in an EDOPro room, by the
		// name they declare on the WebSocket handshake (?client=). A client has
		// to know that room plays EDOPro's cards and rulings before it is let in.
		clients: (process.env.EDOPRO_BRIDGE_CLIENTS ?? "evoduel")
			.split(",")
			.map((name) => name.trim().toLowerCase())
			.filter((name) => name !== ""),
	},
	servers: {
		host: {
			port: Number(process.env.HOST_PORT),
		},
		mercury: {
			port: Number(process.env.YGOPRO_PORT),
			wsPort: Number(process.env.YGOPRO_WEBSOCKET_PORT) || 4002,
			wsHeartbeatIntervalMs: Number(process.env.YGOPRO_WEBSOCKET_HEARTBEAT_MS) || 15000,
		},
		http: {
			port: Number(process.env.HTTP_PORT),
		},
		websocket: {
			port: Number(process.env.WEBSOCKET_PORT),
			duelPort: Number(process.env.WEBSOCKET_DUEL_PORT) || 4001,
		},
	},
	resources: {
		dir: process.env.RESOURCES_DIR ?? "./resources/current",
		manifestPath: process.env.MANIFEST_PATH ?? "./resources.manifest.json",
		ygopro: {
			extraScripts: process.env?.YGOPRO_EXTRA_SCRIPTS?.split(",") ?? [],
		},
	},
	sideTimeoutMinutes: Number(process.env.SIDE_TIMEOUT_MINUTES) || 3,
	reservedDuels: {
		// Stable per deployment slot: the boot sweep closes only the rows this
		// slot left open, and a reservation is played on the instance that claimed it.
		// Required in production when reserved duels are on (checked at boot).
		instanceId: process.env.SERVER_INSTANCE_ID || undefined,
	},
	windbot: parseWindbotConfig(process.env),
	metrics: {
		enabled: process.env.METRICS_ENABLED === "true",
		// The server runs with host networking: bind to an interface only the
		// metrics collector reaches (e.g. the monitoring bridge gateway), never 0.0.0.0.
		host: process.env.METRICS_HOST || "127.0.0.1",
		port: numberFromEnv(process.env.METRICS_PORT, 9464),
		sampleIntervalMs: numberFromEnv(process.env.METRICS_SAMPLE_INTERVAL_MS, 2000),
	},
};
