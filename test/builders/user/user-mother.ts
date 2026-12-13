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

/**
 * An account in primitives. With an id and a role it is one read back from
 * storage; with only the admin role it is the admin the seed creates;
 * without either it is a player about to register.
 */
export interface UserData {
  readonly id?: string;
  readonly username: string;
  readonly passwordHash: string;
  readonly role?: Role;
}

/** The actors of this Mother, so a Testing API can pick one by name. */
export type UserKind = 'aPlayer' | 'aNewAdmin' | 'anAdmin';

/**
 * Object Mother: the accounts of the suite (domain-model "User"), as the raw
 * data `User.register`, `User.createAdmin` or `User.restore` receives. A
 * player is a newly registering account; a new admin is the one the seed
 * creates; a stored admin is one read back from storage. The actor may
 * break a rule on purpose: the domain, not the Mother, decides.
 */
export class UserMother {
  /** A player about to register. */
  static aPlayer(overrides: UserOverrides = {}): UserData {
    return UserMother.build({
      username: 'ronald_g',
      passwordHash: A_PASSWORD_HASH,
      ...overrides,
    });
  }

  /** An administrator the seed is about to create (decision 14). */
  static aNewAdmin(overrides: UserOverrides = {}): UserData {
    return UserMother.build({
      username: 'admin_1',
      passwordHash: A_PASSWORD_HASH,
      role: 'admin',
      ...overrides,
    });
  }

  /** An administrator stored with its role. */
  static anAdmin(overrides: StoredUserOverrides = {}): UserData {
    return UserMother.build({
      id: A_STORED_USER_ID,
      username: 'admin_1',
      passwordHash: A_PASSWORD_HASH,
      role: 'admin',
      ...overrides,
    });
  }

  /** The only assembler; it fills nothing the actors did not say. */
  private static build(data: UserData): UserData {
    return { ...data };
  }
}
