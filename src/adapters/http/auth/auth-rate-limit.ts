/**
 * Rate limits of the auth endpoints (api-contracts §1, rate limits; decision
 * 21). The single source of these values, used by the controller and by the
 * throttler module. They are separate so one can change without the other.
 */

/** `POST /auth/register`: 5 requests per minute per IP. */
export const REGISTER_RATE_LIMIT = { limit: 5, ttl: 60_000 } as const;

/** `POST /auth/login`: 5 attempts per minute per username and IP. */
export const LOGIN_RATE_LIMIT = { limit: 5, ttl: 60_000 } as const;
