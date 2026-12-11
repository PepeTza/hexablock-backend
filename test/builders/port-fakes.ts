import type { IClock } from '../../src/application/ports/clock';
import type { ILevelRepository } from '../../src/application/ports/level-repository';
import type { IPasswordHasher } from '../../src/application/ports/password-hasher';
import type {
  ITokenService,
  TokenClaims,
} from '../../src/application/ports/token-service';
import type { IUserRepository } from '../../src/application/ports/user-repository';
import type { GameId } from '../../src/domain/game/game-id';
import { NewUser, User, UserProps } from '../../src/domain/user/user';
import type { Username } from '../../src/domain/user/username';

/**
 * Object Mother / Test Doubles for the shared ports (Clean Architecture
 * Ch. 28). Shared by every spec so no test rebuilds a port by hand.
 */

/** The admin who saves seed configs and publishes levels in every scenario. */
export const ADMIN_ID = 'admin-1';

/** When the admin's saves and publications happen in every fake. */
export const ADMIN_ACTION_AT = new Date('2026-11-24T10:00:00Z');

/** The instant every fake clock returns. */
export const FIXED_NOW = new Date('2026-11-22T10:00:00.000Z');

export const fixedClock: IClock = { now: () => FIXED_NOW };

/** Fake of the user repository: keeps users in an array, ids `user-N`. */
export class InMemoryUserRepository implements IUserRepository {
  readonly stored: User[];
  private lookupError: Error | null = null;

  constructor(initial: readonly UserProps[] = []) {
    this.stored = initial.map((props) => User.restore(props));
  }

  /** Makes every lookup fail, as when a stored row cannot be rebuilt. */
  failLookupsWith(error: Error): void {
    this.lookupError = error;
  }

  findByUsername(username: Username): Promise<User | null> {
    if (this.lookupError) {
      return Promise.reject(this.lookupError);
    }
    const user = this.stored.find((u) => u.username.equals(username));
    return Promise.resolve(user ?? null);
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.stored.find((u) => u.id === id) ?? null);
  }

  create(newUser: NewUser): Promise<User> {
    const user = User.restore({
      ...newUser,
      id: `user-${this.stored.length + 1}`,
    });
    this.stored.push(user);
    return Promise.resolve(user);
  }
}

/** The readable "hash" the fake hasher gives a password. */
export function fakeHashOf(password: string): string {
  return `hashed:${password}`;
}

/** Fake of the hasher: records every hash it was asked to compare. */
export class FakePasswordHasher implements IPasswordHasher {
  readonly compared: (string | null)[] = [];

  hash(password: string): Promise<string> {
    return Promise.resolve(fakeHashOf(password));
  }

  matches(password: string, hash: string | null): Promise<boolean> {
    this.compared.push(hash);
    return Promise.resolve(hash === fakeHashOf(password));
  }
}

/** Fake of the token service: records what it signed, returns `token-N`. */
export class FakeTokenService implements ITokenService {
  readonly issued: { claims: TokenClaims; expiresAt: Date }[] = [];

  issue(claims: TokenClaims, expiresAt: Date): Promise<string> {
    this.issued.push({ claims, expiresAt });
    return Promise.resolve(`token-${this.issued.length}`);
  }

  verify(): Promise<TokenClaims> {
    return Promise.reject(new Error('not used by the auth use cases'));
  }
}

/**
 * Fake `ILevelRepository` holding the published levels of each game, as
 * `levelId -> gameId`, and the spec of each (`levelId -> spec`; a level
 * without one has an empty spec). Shared by every use case that reads
 * levels.
 */
export class FakeLevelRepository implements ILevelRepository {
  constructor(
    private readonly published: ReadonlyMap<string, GameId> = new Map(),
    private readonly specs: ReadonlyMap<string, unknown> = new Map(),
  ) {}

  findSpec(gameId: GameId, levelId: string): Promise<unknown> {
    if (this.published.get(levelId) !== gameId) {
      return Promise.resolve(null);
    }
    return Promise.resolve(this.specs.get(levelId) ?? {});
  }

  existingIds(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<Set<string>> {
    return Promise.resolve(
      new Set(levelIds.filter((id) => this.published.get(id) === gameId)),
    );
  }
}
