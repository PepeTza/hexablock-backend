import { InvalidUsernameError } from '../../../src/domain/user/username';
import { User } from '../../../src/domain/user/user';
import { Username } from '../../../src/domain/user/username';
import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import type { AuthSession } from '../../../src/application/use-cases/session-issuer';
import { LoginUseCase } from '../../../src/application/use-cases/login.use-case';
import { RefreshTokenUseCase } from '../../../src/application/use-cases/refresh-token.use-case';
import { RegisterUserUseCase } from '../../../src/application/use-cases/register-user.use-case';
import { SessionIssuer } from '../../../src/application/use-cases/session-issuer';
import { UserMother } from '../user/user-mother';
import { expectApplicationError } from '../fakes/application-error-assertions';
import {
  FakePasswordHasher,
  FakeTokenService,
  hashedPasswordOf,
  InMemoryUserRepository,
  testClock,
} from '../fakes/auth-fakes';

type AccountRole = 'player' | 'admin';

interface StoredAccount {
  readonly username: string;
  readonly password: string;
  readonly role: AccountRole;
}

/** Testing API for registering, logging in and refreshing user sessions. */
export class AccountTestAPI {
  private username = 'ronald_g';
  private password = 's3cretPass';
  private refreshTarget: 'existing user' | 'deleted user' = 'existing user';
  private readonly accounts: StoredAccount[] = [];
  private unreadableStoredUser = false;
  private lookupError: InvalidUsernameError | null = null;
  private users: InMemoryUserRepository | null = null;
  private hasher: FakePasswordHasher | null = null;
  private tokens: FakeTokenService | null = null;
  private session: AuthSession | null = null;
  private error: unknown = null;

  // GIVEN
  givenCredentials(username: string, password: string): this {
    this.username = username;
    this.password = password;
    return this;
  }

  givenAnExistingPlayer(username: string, password: string): this {
    this.accounts.push({ username, password, role: 'player' });
    return this;
  }

  givenAnExistingAdmin(username: string, password: string): this {
    this.accounts.push({ username, password, role: 'admin' });
    return this;
  }

  givenStoredUserDataCannotBeRead(): this {
    this.unreadableStoredUser = true;
    return this;
  }

  givenTheTokenBelongsToAnExistingUser(): this {
    this.refreshTarget = 'existing user';
    return this;
  }

  givenTheTokenBelongsToADeletedUser(): this {
    this.refreshTarget = 'deleted user';
    return this;
  }

  // WHEN
  async whenRegistering(): Promise<this> {
    await this.capture(async () => {
      this.prepareFakes();
      return new RegisterUserUseCase(
        this.requiredUsers(),
        this.requiredHasher(),
        this.sessionIssuer(),
      ).execute({ username: this.username, password: this.password });
    });
    return this;
  }

  async whenLoggingIn(): Promise<this> {
    await this.capture(async () => {
      this.prepareFakes();
      return new LoginUseCase(
        this.requiredUsers(),
        this.requiredHasher(),
        this.sessionIssuer(),
      ).execute({ username: this.username, password: this.password });
    });
    return this;
  }

  async whenRefreshing(): Promise<this> {
    await this.capture(async () => {
      this.prepareFakes();
      return new RefreshTokenUseCase(
        this.requiredUsers(),
        this.sessionIssuer(),
      ).execute({
        userId:
          this.refreshTarget === 'existing user' ? 'user-1' : 'deleted-user',
      });
    });
    return this;
  }

  // THEN
  thenTheSessionBelongsTo(username: string, role: AccountRole): this {
    expect(this.error).toBeNull();
    expect(this.session?.accessToken).toBe('token-1');
    expect(this.session?.user).toEqual({ id: 'user-1', username, role });
    return this;
  }

  thenOnlyThePasswordHashIsStored(password: string): this {
    expect(this.requiredUsers().stored()).toHaveLength(1);
    expect(this.requiredUsers().stored()[0]?.passwordHash).toBe(
      hashedPasswordOf(password),
    );
    return this;
  }

  thenTheSessionExpiresNinetyDaysAfterNow(): this {
    const expected = new Date('2027-02-20T10:00:00.000Z');
    expect(this.session?.expiresAt).toEqual(expected);
    expect(this.requiredTokens().issued()).toEqual([
      {
        claims: { userId: 'user-1', username: 'ronald_g', role: 'player' },
        expiresAt: expected,
      },
    ]);
    return this;
  }

  thenTheUsernameIsLowercase(): this {
    expect(this.requiredUsers().stored()).toHaveLength(1);
    expect(this.session?.user.username).toBe(this.username.toLowerCase());
    expect(this.requiredUsers().stored()[0]?.username.value).toBe(
      this.username.toLowerCase(),
    );
    return this;
  }

  thenRegistrationIsRejectedAs(
    kind: ApplicationErrorKind,
    message: string,
  ): this {
    expect(this.session).toBeNull();
    expectApplicationError(this.error, kind, message);
    return this;
  }

  thenLoginIsRejectedAsUnauthorized(): this {
    expect(this.session).toBeNull();
    expect(this.requiredTokens().issued()).toEqual([]);
    expectApplicationError(
      this.error,
      'unauthorized',
      'invalid username or password',
    );
    return this;
  }

  thenThePasswordComparisonUsed(account: 'stored' | 'missing'): this {
    const expectedHash =
      account === 'stored' ? hashedPasswordOf('s3cretPass') : null;
    expect(this.requiredHasher().lastComparedHash()).toBe(expectedHash);
    return this;
  }

  thenTheStoredUsernameErrorIsVisible(): this {
    expect(this.error).toBeInstanceOf(InvalidUsernameError);
    expect(this.error).toBe(this.lookupError);
    expect(this.requiredTokens().issued()).toEqual([]);
    return this;
  }

  thenNoAccountWasStored(): this {
    expect(this.requiredUsers().stored()).toEqual([]);
    return this;
  }

  thenOnlyTheOriginalPlayerRemains(username: string, password: string): this {
    expect(this.requiredUsers().stored()).toHaveLength(1);
    expect(this.requiredUsers().stored()[0]).toMatchObject({
      username: { value: username },
      passwordHash: hashedPasswordOf(password),
      role: 'player',
    });
    return this;
  }

  thenTheRefreshedSessionUsesTheCurrentRole(role: AccountRole): this {
    expect(this.error).toBeNull();
    expect(this.session?.accessToken).toBe('token-1');
    expect(this.session?.user.role).toBe(role);
    expect(this.requiredTokens().issued()[0]?.claims.role).toBe(role);
    return this;
  }

  thenRefreshIsRejectedAsUnauthorized(): this {
    expect(this.session).toBeNull();
    expect(this.requiredTokens().issued()).toEqual([]);
    expectApplicationError(
      this.error,
      'unauthorized',
      'invalid or expired token',
    );
    return this;
  }

  private async capture(run: () => Promise<AuthSession>): Promise<void> {
    try {
      this.session = await run();
    } catch (error: unknown) {
      this.error = error;
    }
  }

  private prepareFakes(): void {
    if (this.users !== null) return;
    this.users = new InMemoryUserRepository();
    this.hasher = new FakePasswordHasher();
    this.tokens = new FakeTokenService();
    for (const [index, account] of this.accounts.entries()) {
      const id = `user-${index + 1}`;
      const actor =
        account.role === 'admin'
          ? UserMother.anAdmin({
              id,
              username: account.username,
              passwordHash: hashedPasswordOf(account.password),
            })
          : UserMother.aPlayer({
              username: account.username,
              passwordHash: hashedPasswordOf(account.password),
            });
      this.users.seed(
        User.restore({
          id,
          username: Username.create(actor.username),
          passwordHash: actor.passwordHash,
          role: account.role,
        }),
      );
    }
    if (this.unreadableStoredUser) {
      this.lookupError = new InvalidUsernameError();
      this.users.failLookupsWith(this.lookupError);
    }
  }

  private sessionIssuer() {
    return new SessionIssuer(this.requiredTokens(), testClock);
  }

  private requiredUsers(): InMemoryUserRepository {
    if (this.users === null) throw new Error('The user fake is not ready');
    return this.users;
  }

  private requiredHasher(): FakePasswordHasher {
    if (this.hasher === null) throw new Error('The password fake is not ready');
    return this.hasher;
  }

  private requiredTokens(): FakeTokenService {
    if (this.tokens === null) throw new Error('The token fake is not ready');
    return this.tokens;
  }
}
