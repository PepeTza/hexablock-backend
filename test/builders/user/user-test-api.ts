import type { Result } from '../../../src/domain/shared/result';
import { type NewUser, User } from '../../../src/domain/user/user';
import { Username } from '../../../src/domain/user/username';
import type { Role } from '../../../src/domain/user/role';
import {
  A_PASSWORD_HASH,
  A_STORED_USER_ID,
  type StoredUserOverrides,
  type UserData,
  type UserKind,
  UserMother,
} from './user-mother';

/**
 * Testing API: a player or administrator account and the username it is
 * known by (domain-model "User", decision 21). `given` records which
 * account, or which name was typed; `when` takes its raw data from
 * `UserMother` and registers, restores or parses it (catching a refusal);
 * `then` checks the account, the parsed name or the refusal.
 */
export class UserTestAPI {
  private kind: UserKind = 'aPlayer';
  private data: StoredUserOverrides = {};
  private typedName = '';
  private user: NewUser | User | null = null;
  private parsed: Result<Username> | null = null;
  private error: unknown = null;

  // GIVEN
  givenAPlayer(): this {
    this.kind = 'aPlayer';
    return this;
  }

  givenAnAccountOfKind(kind: UserKind): this {
    this.kind = kind;
    return this;
  }

  givenANewAdmin(): this {
    this.kind = 'aNewAdmin';
    return this;
  }

  givenAStoredAdmin(): this {
    this.kind = 'anAdmin';
    return this;
  }

  givenNoPasswordHash(): this {
    return this.givenThePasswordHash('');
  }

  givenThePasswordHash(passwordHash: string): this {
    this.data = { ...this.data, passwordHash };
    return this;
  }

  givenTheTypedName(name: string): this {
    this.typedName = name;
    return this;
  }

  // WHEN
  whenTheAccountIsBuilt(): this {
    try {
      this.user = this.registerOrRestore(UserMother[this.kind](this.data));
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  whenTheNameIsParsed(): this {
    this.parsed = Username.parse(this.typedName);
    return this;
  }

  // THEN
  thenItIsANewPlayer(username: string): this {
    expect(this.theUser()).toEqual({
      username: Username.create(username),
      passwordHash: A_PASSWORD_HASH,
      role: 'player',
    });
    return this;
  }

  thenItIsANewAdmin(username: string): this {
    expect(this.theUser()).toEqual({
      username: Username.create(username),
      passwordHash: A_PASSWORD_HASH,
      role: 'admin',
    });
    return this;
  }

  thenItKeepsItsStoredIdentity(username: string, role: Role): this {
    const user = this.theUser() as User;
    expect(user.id).toBe(A_STORED_USER_ID);
    expect(user.username).toEqual(Username.create(username));
    expect(user.role).toBe(role);
    return this;
  }

  thenItIsRefusedWith(message: string): this {
    expect(this.user).toBeNull();
    expect(this.error).toBeInstanceOf(Error);
    expect((this.error as Error).message).toBe(message);
    return this;
  }

  thenTheNameIsRefusedWith(message: string): this {
    expect(this.theParsed()).toEqual({ ok: false, error: message });
    return this;
  }

  thenTheUsernameIs(username: string): this {
    const parsed = this.theParsed();
    expect(parsed.ok && parsed.value.value).toBe(username);
    return this;
  }

  /**
   * A stored account (id and role) is restored; a new admin is created as
   * the seed does; any other one registers.
   */
  private registerOrRestore(data: UserData): NewUser | User {
    const username = Username.create(data.username);
    if (data.id === undefined && data.role === 'admin') {
      return User.createAdmin(username, data.passwordHash);
    }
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

  private theUser(): NewUser | User {
    if (this.user === null) {
      throw new Error('call whenTheAccountIsBuilt first', {
        cause: this.error,
      });
    }
    return this.user;
  }

  private theParsed(): Result<Username> {
    if (this.parsed === null) {
      throw new Error('call whenTheNameIsParsed first');
    }
    return this.parsed;
  }
}
