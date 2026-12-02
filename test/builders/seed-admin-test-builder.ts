import {
  SeedAdminUseCase,
  type SeedAdminOutcome,
} from '../../src/application/use-cases/seed-admin.use-case';
import type { Role } from '../../src/domain/user/role';
import { Username } from '../../src/domain/user/username';
import {
  FakePasswordHasher,
  fakeHashOf,
  InMemoryUserRepository,
} from './port-fakes';

/** The name and password of the admin every scenario seeds. */
export const ADMIN_USERNAME = 'kenneth';
export const ADMIN_PASSWORD = 's3cretAdminPass';

/** Testing API for the first-admin seed (decision 14). */
export class SeedAdminTestBuilder {
  private users = new InMemoryUserRepository();
  private username = ADMIN_USERNAME;
  private password = ADMIN_PASSWORD;

  /** A user that already has the admin's name, with its own password. */
  givenAStoredUser(role: Role, password: string): this {
    return this.givenAStoredUserNamed(ADMIN_USERNAME, role, password);
  }

  givenAStoredUserNamed(username: string, role: Role, password: string): this {
    this.users = new InMemoryUserRepository([
      {
        id: 'user-1',
        username: Username.create(username),
        passwordHash: fakeHashOf(password),
        role,
      },
    ]);
    return this;
  }

  givenTheCredentials(username: string, password: string): this {
    this.username = username;
    this.password = password;
    return this;
  }

  whenTheSeedRuns(): Promise<SeedAdminOutcome> {
    const useCase = new SeedAdminUseCase(this.users, new FakePasswordHasher());
    return useCase.execute({
      username: this.username,
      password: this.password,
    });
  }

  /** Every stored user as plain data, to compare whole rows. */
  storedUsers(): { username: string; passwordHash: string; role: Role }[] {
    return this.users.stored.map((user) => ({
      username: user.username.value,
      passwordHash: user.passwordHash,
      role: user.role,
    }));
  }
}
