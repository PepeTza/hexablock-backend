import { fail, ok, type Result } from '../shared/result';

/** Shortest password a player may choose (decision 21). */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Longest password, in UTF-8 bytes (decision 21). The limit comes from
 * bcrypt, which ignores everything after the first 72 bytes, but it is a rule
 * of the contract: register rejects longer passwords and login never matches
 * them, so nothing is ever truncated silently. Every character takes at least
 * one byte, so this also caps a password at 72 characters.
 */
export const MAX_PASSWORD_BYTES = 72;

const TOO_SHORT = `password must have at least ${MIN_PASSWORD_LENGTH} characters`;
const TOO_LONG = `password must be at most ${MAX_PASSWORD_BYTES} bytes in UTF-8`;

/**
 * Characters of a password as a person counts them: Unicode code points, so
 * an emoji is one character even though it takes two UTF-16 units in
 * `.length`. The client counts the same way (`credential-policy.ts`).
 */
export function passwordCharacters(raw: string): number {
  return [...raw].length;
}

/** The password rule of decision 21: the password itself, or why not. */
export function checkPassword(raw: string): Result<string> {
  if (passwordCharacters(raw) < MIN_PASSWORD_LENGTH) {
    return fail(TOO_SHORT);
  }
  if (new TextEncoder().encode(raw).length > MAX_PASSWORD_BYTES) {
    return fail(TOO_LONG);
  }
  return ok(raw);
}
