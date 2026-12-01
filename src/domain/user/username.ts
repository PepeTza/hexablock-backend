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

/** A name that breaks the username rule. */
export class InvalidUsernameError extends Error {
  constructor() {
    super(
      `username must be ${MIN_USERNAME_LENGTH}-${MAX_USERNAME_LENGTH} characters: ASCII letters, digits and underscore`,
    );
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
  static create(raw: string): Username {
    if (!isValidUsername(raw)) {
      throw new InvalidUsernameError();
    }
    return new Username(raw.toLowerCase());
  }

  equals(other: Username): boolean {
    return this.value === other.value;
  }
}
