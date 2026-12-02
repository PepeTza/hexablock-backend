/**
 * Rate limits of the auth endpoints (api-contracts §1, rate limits; decision
 * 21). The single source of these values, used by the controller, by the
 * throttler module and by `LoginThrottlerGuard` (the per-IP login limit).
 * They are separate so one can change without the other.
 */

/** `POST /auth/register`: 5 requests per minute per IP. */
export const REGISTER_RATE_LIMIT = { limit: 5, ttl: 60_000 } as const;

/** `POST /auth/login`: 5 attempts per minute per username and IP. */
export const LOGIN_RATE_LIMIT = { limit: 5, ttl: 60_000 } as const;

/**
 * `POST /auth/login`: 30 attempts per minute per IP, whatever the username,
 * so one IP cannot try many accounts (password spraying). High enough for a
 * classroom behind one shared IP to log in at once.
 */
export const LOGIN_IP_RATE_LIMIT = { limit: 30, ttl: 60_000 } as const;
