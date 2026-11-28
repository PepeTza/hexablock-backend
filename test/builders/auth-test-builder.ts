import type { TokenClaims } from '../../src/application/ports/token-service';
import { LoginUseCase } from '../../src/application/use-cases/login.use-case';
import { RefreshTokenUseCase } from '../../src/application/use-cases/refresh-token.use-case';
import { RegisterUserUseCase } from '../../src/application/use-cases/register-user.use-case';
import {
  type AuthSession,
  SessionIssuer,
} from '../../src/application/use-cases/session-issuer';
import type { Role } from '../../src/domain/user/role';
import type { User, UserProps } from '../../src/domain/user/user';
import { Username } from '../../src/domain/user/username';
import {
  FakePasswordHasher,
  fakeHashOf,
  FakeTokenService,
  fixedClock,
  InMemoryUserRepository,
} from './port-fakes';

/**
 * Testing API handle for the account and session use cases (Clean
 * Architecture Ch. 28). Tests act on the `User` aggregate through the use
 * cases and observe the results, never the wiring.
 */
export class AuthScenario {
  constructor(
    private readonly users: InMemoryUserRepository,
    private readonly hasher: FakePasswordHasher,
    private readonly tokens: FakeTokenService,
  ) {}

  private get sessions(): SessionIssuer {
    return new SessionIssuer(this.tokens, fixedClock);
  }

  whenRegistering(username: string, password: string): Promise<AuthSession> {
    return new RegisterUserUseCase(
      this.users,
      this.hasher,
      this.sessions,
    ).execute({ username, password });
  }

  whenLoggingIn(username: string, password: string): Promise<AuthSession> {
    return new LoginUseCase(this.users, this.hasher, this.sessions).execute({
      username,
      password,
    });
  }

  whenRefreshing(userId: string): Promise<AuthSession> {
    return new RefreshTokenUseCase(this.users, this.sessions).execute({
      userId,
    });
  }

  storedUsers(): readonly User[] {
    return this.users.stored;
  }

  issuedTokens(): readonly { claims: TokenClaims; expiresAt: Date }[] {
    return this.tokens.issued;
  }

  /** How many stored hashes were compared with a password. */
  passwordComparisons(): number {
    return this.hasher.compared.length;
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * the accounts that already exist, in ubiquitous language, without coupling
 * tests to the constructors of the use cases or their ports.
 */
export class AuthTestBuilder {
  private readonly accounts: UserProps[] = [];
  private lookupError: Error | null = null;

  givenPlayer(username: string, password: string): this {
    return this.givenAccount(username, password, 'player');
  }

  givenAdmin(username: string, password: string): this {
    return this.givenAccount(username, password, 'admin');
  }

  /** Every lookup by name fails, as when a stored row is corrupt. */
  givenUnreadableStoredUsers(error: Error): this {
    this.lookupError = error;
    return this;
  }

  build(): AuthScenario {
    const users = new InMemoryUserRepository(this.accounts);
    if (this.lookupError) {
      users.failLookupsWith(this.lookupError);
    }
    return new AuthScenario(
      users,
      new FakePasswordHasher(),
      new FakeTokenService(),
    );
  }

  private givenAccount(username: string, password: string, role: Role): this {
    this.accounts.push({
      id: `user-${this.accounts.length + 1}`,
      username: Username.create(username),
      passwordHash: fakeHashOf(password),
      role,
    });
    return this;
  }
}
