import { NextFunction, Request, Response } from "express";

import { Redis } from "@shared/db/redis/infrastructure/Redis";
import { isRateLimited, RateLimitStore } from "@shared/rate-limit/application/isRateLimited";
import { config } from "src/config";

const WINDOW_SECONDS = 60;
const MAX_REQUESTS = 60;
// Entering the queue is a rare, deliberate action (one POST per match attempt),
// so its budget can be far smaller than the read/poll budget while still
// covering several players behind one shared NAT IP.
const ENQUEUE_MAX_REQUESTS = 20;
// Lobby screens poll the public queue counts; a dedicated bucket keeps that
// traffic from eating the status-poll budget of a player behind the same IP.
const QUEUE_DEPTH_MAX_REQUESTS = 30;
const CLIENT_DIAGNOSTICS_MAX_REQUESTS = 10;
// A browser sends each funnel step once; the cap covers players behind one NAT IP.
const CLIENT_FUNNEL_MAX_REQUESTS = 30;

export { isRateLimited };
export type { RateLimitStore };

export type RateLimitMiddlewareFn = (
	request: Request,
	response: Response,
	next: NextFunction,
) => Promise<void>;

/**
 * Builds a per-IP fixed-window limiter over its own Redis bucket
 * (`rate-limit:<scope>:<ip>`). Separate scopes keep budgets independent: a
 * client saturating one scope's bucket cannot 429 another scope's traffic.
 */
export function createRateLimitMiddleware(
	scope: string,
	max: number,
	windowSeconds: number = WINDOW_SECONDS,
): RateLimitMiddlewareFn {
	return async function rateLimit(
		request: Request,
		response: Response,
		next: NextFunction,
	): Promise<void> {
		const redis = Redis.getInstance();
		const ip = request.ip;

		if (!config.rateLimit.enabled || !redis || !ip) {
			next();

			return;
		}

		try {
			const limited = await isRateLimited(redis, `rate-limit:${scope}:${ip}`, max, windowSeconds);
			if (limited) {
				response.status(429).json({ error: "Too many requests. Please slow down." });

				return;
			}
		} catch {
			// Fail-open: a limiter error must never take down a public read-only page.
		}

		next();
	};
}

/**
 * Shared bucket for read/poll style routes. The "inspect" key segment is live
 * deployed Redis state (and ops tooling may match on it) — keep it stable.
 */
export const RateLimitMiddleware = createRateLimitMiddleware("inspect", MAX_REQUESTS);

/**
 * Dedicated bucket for POST /api/matchmaking/queue so status-poll traffic from
 * other clients behind the same IP can never starve a player's enqueue.
 */
export const EnqueueRateLimitMiddleware = createRateLimitMiddleware(
	"enqueue",
	ENQUEUE_MAX_REQUESTS,
);

/** Dedicated bucket for the public GET /api/matchmaking/depth counts. */
export const QueueDepthRateLimitMiddleware = createRateLimitMiddleware(
	"queue-depth",
	QUEUE_DEPTH_MAX_REQUESTS,
);

/**
 * Dedicated bucket for POST /api/client-diagnostics. A healthy client sends
 * nothing; the cap keeps a broken or hostile one from flooding the log.
 */
export const ClientDiagnosticsRateLimitMiddleware = createRateLimitMiddleware(
	"client-diagnostics",
	CLIENT_DIAGNOSTICS_MAX_REQUESTS,
);

/** Dedicated bucket for POST /api/client-funnel, a few steps per new player. */
export const ClientFunnelRateLimitMiddleware = createRateLimitMiddleware(
	"client-funnel",
	CLIENT_FUNNEL_MAX_REQUESTS,
);

/** Dedicated bucket for POST /api/me/active-duel, asked once when the client opens. */
export const ActiveDuelRateLimitMiddleware = createRateLimitMiddleware(
	"active-duel",
	ENQUEUE_MAX_REQUESTS,
);
