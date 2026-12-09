import { fail, ok, type Result } from '../shared/result';

/** Shortest username (api-contracts §3, decision 21). */
export const MIN_USERNAME_LENGTH = 3;

/** Longest username (api-contracts §3, decision 21). */
export const MAX_USERNAME_LENGTH = 20;

/**
 * Characters a username may use: ASCII letters, digits and `_`. The HTTP DTO
 * imports these three rules, so a change here can never make the domain
 * reject a name the DTO accepted.
 */
export const USERNAME_CHAR_PATTERN = /^[A-Za-z0-9_]+$/;

function isValidUsername(raw: string): boolean {
  return (
    raw.length >= MIN_USERNAME_LENGTH &&
    raw.length <= MAX_USERNAME_LENGTH &&
    USERNAME_CHAR_PATTERN.test(raw)
  );
}

const INVALID_USERNAME_MESSAGE = `username must be ${MIN_USERNAME_LENGTH}-${MAX_USERNAME_LENGTH} characters: ASCII letters, digits and underscore`;

/** A name that breaks the username rule. */
export class InvalidUsernameError extends Error {
  constructor() {
    super(INVALID_USERNAME_MESSAGE);
    this.name = 'InvalidUsernameError';
  }
}

/**
 * Value Object: a valid username, always in lower case so that uniqueness is
 * case-insensitive ("Ronald" and "ronald" are the same user, data-model
 * `users`). Once created it is always valid; it has no identity of its own.
 */
export class Username {
  private constructor(readonly value: string) {}

  /**
   * Checks the rule on the raw text and only then lower-cases it: some
   * non-ASCII characters (the Kelvin sign 'K') become ASCII letters when
   * lower-cased and would otherwise slip through.
   */
  static parse(raw: string): Result<Username> {
    if (!isValidUsername(raw)) {
      return fail(INVALID_USERNAME_MESSAGE);
    }
    return ok(new Username(raw.toLowerCase()));
  }

  /**
   * For trusted input (stored data, a checked DTO): a broken rule there is a
   * bug or corrupt data, so it throws `InvalidUsernameError`. Input typed by
   * a player goes through `parse`.
   */
  static create(raw: string): Username {
    const result = Username.parse(raw);
    if (!result.ok) {
      throw new InvalidUsernameError();
    }
    return result.value;
  }

  equals(other: Username): boolean {
    return this.value === other.value;
  }
}
