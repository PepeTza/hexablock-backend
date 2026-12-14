import { randomBytes } from 'node:crypto';

import { MAX_USERNAME_LENGTH } from '../../../src/domain/user/username';

export const AUTH_E2E_PREFIX = 'e2e_auth_';
export const AUTH_E2E_PASSWORD = 's3cretPass';

export interface AuthCredentials {
  readonly username: string;
  readonly password?: string;
}

/**
 * Object Mother for Auth E2E credentials. Can build deliberately invalid
 * usernames and passwords because validating and rejecting them is what the
 * Auth E2E suite tests.
 */
export class AuthCredentialsMother {
  /** A unique valid username within the 20-character limit. */
  static uniqueUsername(): string {
    return `${AUTH_E2E_PREFIX}${randomBytes(4).toString('hex')}`;
  }

  static aValidAccount(
    overrides: Partial<AuthCredentials> = {},
  ): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
      password: AUTH_E2E_PASSWORD,
      ...overrides,
    });
  }

  /** 40 characters, 80 bytes in UTF-8 ('ñ' takes 2 bytes). */
  static anOver72BytePasswordAccount(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
      password: 'ñ'.repeat(40),
    });
  }

  /** 4 code points, though `.length` counts 8 UTF-16 units. */
  static aFourEmojiPasswordAccount(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
      password: '😀'.repeat(4),
    });
  }

  /** 4 variation-selector hearts = 8 Unicode code points. */
  static anEightCodePointHeartPasswordAccount(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
      password: '❤️'.repeat(4),
    });
  }

  /** Valid characters, one more than the domain's maximum. */
  static aTooLongUsernameAccount(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: `${AUTH_E2E_PREFIX}${'x'.repeat(MAX_USERNAME_LENGTH - AUTH_E2E_PREFIX.length + 1)}`,
      password: AUTH_E2E_PASSWORD,
    });
  }

  /** A 72-byte password, the longest register accepts. */
  static a72BytePasswordAccount(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
      password: 'p'.repeat(72),
    });
  }

  static aMalformedUsernameCredentials(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: 'not a valid name!',
      password: AUTH_E2E_PASSWORD,
    });
  }

  static aPasswordlessLogin(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: AuthCredentialsMother.uniqueUsername(),
    });
  }

  static anInvalidRegistration(): AuthCredentials {
    return AuthCredentialsMother.build({
      username: 'ab',
      password: 'short',
    });
  }

  static aMaxLengthPrefix(): string {
    return AUTH_E2E_PREFIX.padEnd(MAX_USERNAME_LENGTH, 'x');
  }

  private static build(data: AuthCredentials): AuthCredentials {
    return { ...data };
  }
}
