import { failTheNextNativeHash } from './native-bcrypt-fixture';
import { BcryptPasswordHasher } from '../../../src/adapters/security/bcrypt-password-hasher';
import { expectApplicationError } from '../fakes/application-error-assertions';

/** Testing API for the real bcrypt adapter and a transient native failure. */
export class BcryptPasswordHasherTestAPI {
  private original = 's3cretPass';
  private attempt = 's3cretPass';
  private failFirst = false;
  private hash: string | undefined;
  private originalMatches: boolean | undefined;
  private attemptMatches: boolean | undefined;
  private failure: Error | undefined;
  private firstError: unknown;
  private error: unknown;

  givenPasswords(original: string, attempt = original): this {
    this.original = original;
    this.attempt = attempt;
    return this;
  }

  givenNoStoredHash(nativeHash: 'succeeds' | 'fails once' = 'succeeds'): this {
    this.failFirst = nativeHash === 'fails once';
    return this;
  }

  async whenThePasswordIsHashed(): Promise<this> {
    try {
      this.hash = await new BcryptPasswordHasher(4).hash(this.original);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheStoredPasswordIsChecked(): Promise<this> {
    return this.checkStoredPassword(false);
  }

  async whenTheOriginalAndVariantAreChecked(): Promise<this> {
    return this.checkStoredPassword(true);
  }

  private async checkStoredPassword(originalFirst: boolean): Promise<this> {
    const hasher = new BcryptPasswordHasher(4);
    try {
      this.hash = await hasher.hash(this.original);
      if (originalFirst)
        this.originalMatches = await hasher.matches(this.original, this.hash);
      this.attemptMatches = await hasher.matches(this.attempt, this.hash);
      if (!originalFirst)
        this.originalMatches = await hasher.matches(this.original, this.hash);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenCheckingWithoutAStoredHash(): Promise<this> {
    const hasher = new BcryptPasswordHasher(4);
    if (this.failFirst) {
      this.failure = new Error('transient failure');
      failTheNextNativeHash(this.failure);
      try {
        await hasher.matches(this.attempt, null);
      } catch (error: unknown) {
        this.firstError = error;
      } finally {
        failTheNextNativeHash(undefined);
      }
    }
    try {
      this.attemptMatches = await hasher.matches(this.attempt, null);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenOnlyTheOriginalMatches(): this {
    expect(this.hash).toEqual(expect.any(String));
    expect(this.hash).not.toContain(this.original);
    return this.thenTheAttemptIsRejectedAndTheOriginalMatches();
  }

  thenTheAttemptIsRejectedAndTheOriginalMatches(): this {
    expect(this.originalMatches).toBe(true);
    return this.thenTheAttemptMatches(false);
  }

  thenTheAttemptMatches(expected: boolean): this {
    expect(this.error).toBeUndefined();
    expect(this.attemptMatches).toBe(expected);
    return this;
  }

  thenHashingIsRejected(): this {
    expectApplicationError(
      this.error,
      'invalid',
      'password must be at most 72 bytes in UTF-8',
    );
    return this;
  }

  thenTheFirstCheckFailsAndTheRetryReturnsFalse(): this {
    expect(this.firstError).toBeInstanceOf(Error);
    expect(this.firstError).toBe(this.failure);
    return this.thenTheAttemptMatches(false);
  }
}
