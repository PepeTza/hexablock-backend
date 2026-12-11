import { type NewUser, User } from '../../../src/domain/user/user';
import { Username } from '../../../src/domain/user/username';
import type { Role } from '../../../src/domain/user/role';

/** A bcrypt-shaped hash; its value never matters to the user rules. */
export const A_PASSWORD_HASH =
  '$2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';

/** The id the database gave the stored administrator. */
export const A_STORED_USER_ID = '7f1c0000-0000-4000-8000-000000000001';

/** Primitive overrides for a user actor. */
export interface UserOverrides {
  readonly username?: string;
  readonly passwordHash?: string;
}

/** Primitive overrides for a stored user actor. */
export interface StoredUserOverrides extends UserOverrides {
  readonly id?: string;
}

interface UserData {
  readonly id?: string;
  readonly username: string;
  readonly passwordHash: string;
  readonly role?: Role;
}

/**
 * Object Mother: the accounts of the suite (domain-model "User"). A player
 * is a newly registered account; an admin is one read back from storage.
 */
export class UserMother {
  /** A player who has just registered. */
  static aPlayer(overrides: UserOverrides = {}): NewUser {
    return UserMother.build({
      username: 'ronald_g',
      passwordHash: A_PASSWORD_HASH,
      ...overrides,
    });
  }

  /** An administrator restored from storage, with its stored role. */
  static anAdmin(overrides: StoredUserOverrides = {}): User {
    return UserMother.build({
      id: A_STORED_USER_ID,
      username: 'admin_1',
      passwordHash: A_PASSWORD_HASH,
      role: 'admin',
      ...overrides,
    });
  }

  /**
   * The only assembler. With an id it restores a stored user; without one
   * it registers a new player. Both refuse an invalid actor (they throw).
   */
  private static build(data: {
    readonly username: string;
    readonly passwordHash: string;
  }): NewUser;
  private static build(data: {
    readonly id: string;
    readonly username: string;
    readonly passwordHash: string;
    readonly role: Role;
  }): User;
  private static build(data: UserData): NewUser | User {
    const username = Username.create(data.username);
    if (data.id === undefined || data.role === undefined) {
      return User.register(username, data.passwordHash);
    }
    return User.restore({
      id: data.id,
      username,
      passwordHash: data.passwordHash,
      role: data.role,
    });
  }
}
