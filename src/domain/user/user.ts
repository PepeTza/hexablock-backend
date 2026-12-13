import type { Role } from './role';
import type { Username } from './username';

/**
 * A user that is not stored yet: the database assigns its `id`. The private
 * constructor means only `User.register` and `User.createAdmin` build one,
 * so `IUserRepository.create` never gets an object that skipped their
 * checks (#125), as `LevelDefinition` and `SeedConfig` do.
 */
export class NewUser {
  // Type only, no runtime field: a private member makes the class nominal,
  // so an object literal of the same shape does not type-check.
  declare private readonly fromAFactory: true;

  private constructor(
    readonly username: Username,
    readonly passwordHash: string,
    readonly role: Role,
  ) {}

  /** For `User.register`: a player, with a real hash. */
  static player(username: Username, passwordHash: string): NewUser {
    assertHash(passwordHash);
    return new NewUser(username, passwordHash, 'player');
  }

  /** For `User.createAdmin`: an administrator, with a real hash. */
  static admin(username: Username, passwordHash: string): NewUser {
    assertHash(passwordHash);
    return new NewUser(username, passwordHash, 'admin');
  }
}

/** Everything a stored user has. */
export interface UserProps {
  readonly id: string;
  readonly username: Username;
  readonly passwordHash: string;
  readonly role: Role;
}

/**
 * Entity: a player or administrator account (domain-model "User"). Its
 * identity is `id`; the name is unique and the password is kept only as a
 * hash, never in plain text (RNF-10).
 */
export class User {
  readonly id: string;
  readonly username: Username;
  readonly passwordHash: string;
  readonly role: Role;

  private constructor(props: UserProps) {
    this.id = props.id;
    this.username = props.username;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
  }

  /**
   * A new account is always a player (api-contracts §3): nobody can register
   * as an administrator.
   */
  static register(username: Username, passwordHash: string): NewUser {
    return NewUser.player(username, passwordHash);
  }

  /**
   * The first administrator, created only by the seed script from the
   * hosting's secrets (decision 14); no endpoint ever calls it.
   */
  static createAdmin(username: Username, passwordHash: string): NewUser {
    return NewUser.admin(username, passwordHash);
  }

  /** Rebuilds a user read from storage, keeping its stored role. */
  static restore(props: UserProps): User {
    assertHash(props.passwordHash);
    return new User(props);
  }
}

/** A hash that is empty or only blanks is no hash (#125). */
function assertHash(passwordHash: string): void {
  if (passwordHash.trim() === '') {
    throw new Error('A user needs a password hash');
  }
}
