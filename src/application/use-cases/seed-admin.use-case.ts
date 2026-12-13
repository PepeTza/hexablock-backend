import { User } from '../../domain/user/user';
import { ApplicationError } from '../errors/application-error';
import type { IPasswordHasher } from '../ports/password-hasher';
import type { IUserRepository } from '../ports/user-repository';
import { type Credentials, checkNewCredentials } from './credentials';

/** What one run of the seed did: idempotent, so a rerun is `unchanged`. */
export type SeedAdminOutcome = 'created' | 'unchanged';

/**
 * Decision 14: creates the first administrator from the hosting's secrets.
 * Idempotent: running it again leaves an existing admin as it is, password
 * included. It never promotes a player: whoever registered that name would
 * become an admin with their own password.
 */
export class SeedAdminUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly hasher: IPasswordHasher,
  ) {}

  async execute(credentials: Credentials): Promise<SeedAdminOutcome> {
    // The seed has no HTTP DTO, so the domain rules are its only check.
    const { username, password } = checkNewCredentials(credentials);

    const existing = await this.users.findByUsername(username);
    if (existing?.role === 'admin') {
      return 'unchanged';
    }
    if (existing) {
      throw new ApplicationError(
        'conflict',
        `"${username.value}" already belongs to a player; the seed never promotes a player to admin`,
      );
    }

    const passwordHash = await this.hasher.hash(password);
    await this.users.create(User.createAdmin(username, passwordHash));
    return 'created';
  }
}
