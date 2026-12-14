import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import { SeedAdminUseCase } from '../../../src/application/use-cases/seed-admin.use-case';
import type { SeedAdminOutcome } from '../../../src/application/use-cases/seed-admin.use-case';
import type { Role } from '../../../src/domain/user/role';
import { Username } from '../../../src/domain/user/username';
import { User } from '../../../src/domain/user/user';
import { expectApplicationError } from '../fakes/application-error-assertions';
import {
  FakePasswordHasher,
  hashedPasswordOf,
  InMemoryUserRepository,
} from '../fakes/auth-fakes';
import { UserMother } from '../user/user-mother';

const ADMIN_USERNAME = 'kenneth';
const ADMIN_PASSWORD = 's3cretAdminPass';

interface StoredAccount {
  readonly username: string;
  readonly password: string;
  readonly role: Role;
}

/** Testing API for the idempotent first-administrator seed. */
export class SeedAdminTestAPI {
  private username = ADMIN_USERNAME;
  private password = ADMIN_PASSWORD;
  private existingAccount: StoredAccount | null = null;
  private users: InMemoryUserRepository | null = null;
  private outcome: SeedAdminOutcome | null = null;
  private error: unknown = null;

  // GIVEN
  givenCredentials(username: string, password: string): this {
    this.username = username;
    this.password = password;
    return this;
  }

  givenAnExistingUser(username: string, role: Role, password: string): this {
    this.existingAccount = { username, role, password };
    return this;
  }

  // WHEN
  async whenTheSeedRuns(): Promise<this> {
    this.prepareFakes();
    try {
      this.outcome = await new SeedAdminUseCase(
        this.requiredUsers(),
        new FakePasswordHasher(),
      ).execute({ username: this.username, password: this.password });
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheAdminWasCreated(
    username = ADMIN_USERNAME,
    password = ADMIN_PASSWORD,
  ): this {
    expect(this.error).toBeNull();
    expect(this.outcome).toBe('created');
    expect(this.storedAccounts()).toEqual([
      { username, passwordHash: hashedPasswordOf(password), role: 'admin' },
    ]);
    return this;
  }

  thenBothAdminsWereStored(): this {
    expect(this.error).toBeNull();
    expect(this.outcome).toBe('created');
    expect(this.storedAccounts()).toEqual([
      {
        username: 'ronald',
        passwordHash: hashedPasswordOf('ronaldPass1'),
        role: 'admin',
      },
      {
        username: ADMIN_USERNAME,
        passwordHash: hashedPasswordOf(ADMIN_PASSWORD),
        role: 'admin',
      },
    ]);
    return this;
  }

  thenTheExistingAdminWasUnchanged(password: string): this {
    expect(this.error).toBeNull();
    expect(this.outcome).toBe('unchanged');
    expect(this.storedAccounts()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: hashedPasswordOf(password),
        role: 'admin',
      },
    ]);
    return this;
  }

  thenThePlayerWasNotPromoted(password: string): this {
    expectApplicationError(
      this.error,
      'conflict',
      '"kenneth" already belongs to a player; the seed never promotes a player to admin',
    );
    expect(this.storedAccounts()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: hashedPasswordOf(password),
        role: 'player',
      },
    ]);
    return this;
  }

  thenTheCredentialsAreRejected(
    kind: ApplicationErrorKind,
    message: string,
  ): this {
    expectApplicationError(this.error, kind, message);
    return this;
  }

  thenNoAccountWasStored(): this {
    expect(this.storedAccounts()).toEqual([]);
    return this;
  }

  private prepareFakes(): void {
    if (this.users !== null) return;
    this.users = new InMemoryUserRepository();
    if (this.existingAccount === null) return;
    const { username, password, role } = this.existingAccount;
    const actor =
      role === 'admin'
        ? UserMother.anAdmin({
            id: 'user-1',
            username,
            passwordHash: hashedPasswordOf(password),
          })
        : UserMother.aPlayer({
            username,
            passwordHash: hashedPasswordOf(password),
          });
    this.users.seed(
      User.restore({
        id: 'user-1',
        username: Username.create(actor.username),
        passwordHash: actor.passwordHash,
        role,
      }),
    );
  }

  private storedAccounts(): {
    username: string;
    passwordHash: string;
    role: Role;
  }[] {
    return this.requiredUsers()
      .stored()
      .map((user) => ({
        username: user.username.value,
        passwordHash: user.passwordHash,
        role: user.role,
      }));
  }

  private requiredUsers(): InMemoryUserRepository {
    if (this.users === null) throw new Error('The user fake is not ready');
    return this.users;
  }
}
