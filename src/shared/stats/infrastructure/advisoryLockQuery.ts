// Encodes (user_id, rank_id, season) with a length-prefixed field so the
// concatenation stays injective even when a value contains the delimiter — a
// plain "a|b|c" join can collide for two different inputs. Shared verbatim
// between `RatingPostgresRepository` and `PlayerStatsPostgresRepository` so
// the server credit path and the API's ladder-locking path genuinely
// serialize against the same key.
/**
 * Third field of the key for a player's Elo in one ladder. Elo is continuous
 * across seasons, so its lock carries this fixed scope where a ladder's season
 * credit carries the season number. The API's annulment path locks with the
 * same value (`RATING_LOCK_SCOPE` in its advisoryLockQuery); the two must stay
 * equal or a live match and an annulment stop serializing.
 */
export const RATING_LOCK_SCOPE = "elo";

export const ADVISORY_LOCK_QUERY = `
	SELECT pg_advisory_xact_lock(hashtextextended($1 || ':' || length($2)::text || ':' || $2 || ':' || $3, 0))
`;
