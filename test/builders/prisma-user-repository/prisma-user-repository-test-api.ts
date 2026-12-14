import { Prisma, type User as UserRow } from '@prisma/client';
import {
  PrismaUserRepository,
  type UserClient,
} from '../../../src/adapters/persistence/prisma-user-repository';
import { User } from '../../../src/domain/user/user';
import { Username } from '../../../src/domain/user/username';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { A_STORED_USER_ID, UserMother } from '../user/user-mother';

const USERNAME = 'ronald_g';
const HASH = '$2b$12$hash';

class InMemoryUserDelegate {
  constructor(public row: UserRow | null) {}

  create = ({
    data,
  }: {
    data: Pick<UserRow, 'username' | 'passwordHash' | 'role'>;
  }): Promise<UserRow> => {
    if (this.row?.username === data.username) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed on the fields: (`username`)',
          { code: 'P2002', clientVersion: 'test' },
        ),
      );
    }
    this.row = {
      ...data,
      id: A_STORED_USER_ID,
      createdAt: new Date('2026-11-22T10:00:00Z'),
    };
    return Promise.resolve(this.row);
  };

  findUnique = ({
    where,
  }: Prisma.UserFindUniqueArgs): Promise<UserRow | null> =>
    Promise.resolve(
      this.row !== null &&
        (where.id === this.row.id || where.username === this.row.username)
        ? this.row
        : null,
    );
}

/** Testing API for persisting and finding users through their Prisma adapter. */
export class PrismaUserRepositoryTestAPI {
  private playerExists = false;
  private delegate: InMemoryUserDelegate | undefined;
  private originalRow: UserRow | null = null;
  private created: User | undefined;
  private byName: User | null = null;
  private byId: User | null = null;
  private error: unknown;

  givenAFreeUsername(): this {
    this.playerExists = false;
    return this;
  }

  givenTheUsernameIsTaken(): this {
    return this.givenAStoredPlayer();
  }

  givenAStoredPlayer(): this {
    this.playerExists = true;
    return this;
  }

  async whenTheUserIsCreated(): Promise<this> {
    const repository = this.prepareRepository();
    const actor = UserMother.aPlayer({
      username: USERNAME,
      passwordHash: HASH,
    });
    try {
      this.created = await repository.create(
        User.register(Username.create(actor.username), actor.passwordHash),
      );
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheUserIsLookedUp(): Promise<this> {
    const repository = this.prepareRepository();
    try {
      this.byName = await repository.findByUsername(Username.create(USERNAME));
      this.byId = await repository.findById(A_STORED_USER_ID);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenThePlayerIsStored(): this {
    expect(this.error).toBeUndefined();
    expect(this.created?.id).toBe(A_STORED_USER_ID);
    expect(this.created?.username.value).toBe(USERNAME);
    expect(this.created?.role).toBe('player');
    expect(this.delegate?.row).toMatchObject({
      username: USERNAME,
      passwordHash: HASH,
      role: 'player',
    });
    return this;
  }

  thenTheDuplicateIsRejectedWithoutChangingTheUser(): this {
    expectApplicationError(this.error, 'conflict', 'username already taken');
    expect(this.created).toBeUndefined();
    expect(this.delegate?.row).toEqual(this.originalRow);
    return this;
  }

  thenThePlayerCanBeFoundBothWays(): this {
    expect(this.error).toBeUndefined();
    expect(this.byName?.id).toBe(A_STORED_USER_ID);
    expect(this.byId?.username.value).toBe(USERNAME);
    return this;
  }

  private prepareRepository(): PrismaUserRepository {
    const actor = UserMother.aPlayer({
      username: USERNAME,
      passwordHash: HASH,
    });
    this.originalRow = this.playerExists
      ? {
          ...actor,
          id: A_STORED_USER_ID,
          role: 'player',
          createdAt: new Date('2026-11-22T10:00:00Z'),
        }
      : null;
    this.delegate = new InMemoryUserDelegate(
      this.originalRow === null ? null : { ...this.originalRow },
    );
    return new PrismaUserRepository({
      user: this.delegate,
    } as unknown as UserClient);
  }
}
