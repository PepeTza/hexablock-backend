import type { IClock } from '../../../src/application/ports/clock';
import type { IPasswordHasher } from '../../../src/application/ports/password-hasher';
import type {
  ITokenService,
  TokenClaims,
} from '../../../src/application/ports/token-service';
import type { IUserRepository } from '../../../src/application/ports/user-repository';
import { NewUser, User } from '../../../src/domain/user/user';
import type { Username } from '../../../src/domain/user/username';

export const TEST_NOW = new Date('2026-11-22T10:00:00.000Z');

export const testClock: IClock = { now: () => TEST_NOW };

export function hashedPasswordOf(password: string): string {
  return `hashed:${password}`;
}

export class InMemoryUserRepository implements IUserRepository {
  private readonly users: User[] = [];
  private lookupError: Error | null = null;

  failLookupsWith(error: Error): void {
    this.lookupError = error;
  }

  seed(user: User): void {
    this.users.push(user);
  }

  findByUsername(username: Username): Promise<User | null> {
    if (this.lookupError) return Promise.reject(this.lookupError);
    return Promise.resolve(
      this.users.find((user) => user.username.equals(username)) ?? null,
    );
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.users.find((user) => user.id === id) ?? null);
  }

  create(user: NewUser): Promise<User> {
    const stored = User.restore({
      id: `user-${this.users.length + 1}`,
      username: user.username,
      passwordHash: user.passwordHash,
      role: user.role,
    });
    this.users.push(stored);
    return Promise.resolve(stored);
  }

  stored(): readonly User[] {
    return [...this.users];
  }
}

export class FakePasswordHasher implements IPasswordHasher {
  private comparisonHash: string | null | undefined;

  hash(password: string): Promise<string> {
    return Promise.resolve(hashedPasswordOf(password));
  }

  matches(password: string, hash: string | null): Promise<boolean> {
    if (this.comparisonHash !== undefined) {
      return Promise.reject(
        new Error('The password challenge was already evaluated'),
      );
    }
    this.comparisonHash = hash;
    return Promise.resolve(hash === hashedPasswordOf(password));
  }

  lastComparedHash(): string | null | undefined {
    return this.comparisonHash;
  }
}

export class FakeTokenService implements ITokenService {
  private readonly tokens: { claims: TokenClaims; expiresAt: Date }[] = [];

  issue(claims: TokenClaims, expiresAt: Date): Promise<string> {
    this.tokens.push({ claims, expiresAt });
    return Promise.resolve(`token-${this.tokens.length}`);
  }

  verify(): Promise<TokenClaims> {
    return Promise.reject(new Error('not used by these use cases'));
  }

  issued(): readonly { claims: TokenClaims; expiresAt: Date }[] {
    return [...this.tokens];
  }
}
