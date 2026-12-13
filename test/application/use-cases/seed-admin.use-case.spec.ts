import { ApplicationError } from '../../../src/application/errors/application-error';
import {
  ADMIN_PASSWORD,
  ADMIN_USERNAME,
  SeedAdminTestBuilder,
} from '../../builders/seed-admin-test-builder';

describe('SeedAdminUseCase', () => {
  it('should_create_an_admin_when_the_username_is_free', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder();

    // Act
    const outcome = await seed.whenTheSeedRuns();

    // Assert
    expect(outcome).toBe('created');
    expect(seed.storedUsers()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: `hashed:${ADMIN_PASSWORD}`,
        role: 'admin',
      },
    ]);
  });

  it('should_create_an_admin_when_the_password_has_exactly_8_characters', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenTheCredentials(
      ADMIN_USERNAME,
      'exactly8',
    );

    // Act
    const outcome = await seed.whenTheSeedRuns();

    // Assert
    expect(outcome).toBe('created');
    expect(seed.storedUsers()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: 'hashed:exactly8',
        role: 'admin',
      },
    ]);
  });

  it.each(['ñ'.repeat(36), '❤️'.repeat(4)])(
    'should_create_an_admin_when_the_password_is_at_a_limit_of_the_rule (%s)',
    async (password) => {
      // Arrange: 72 bytes in UTF-8, and 8 code points with variation selectors.
      const seed = new SeedAdminTestBuilder().givenTheCredentials(
        ADMIN_USERNAME,
        password,
      );

      // Act
      const outcome = await seed.whenTheSeedRuns();

      // Assert
      expect(outcome).toBe('created');
      expect(seed.storedUsers()).toEqual([
        {
          username: ADMIN_USERNAME,
          passwordHash: `hashed:${password}`,
          role: 'admin',
        },
      ]);
    },
  );

  it('should_create_a_second_admin_when_the_username_differs_from_the_stored_admin', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenAStoredUserNamed(
      'ronald',
      'admin',
      'ronaldPass1',
    );

    // Act
    const outcome = await seed.whenTheSeedRuns();

    // Assert
    expect(outcome).toBe('created');
    expect(seed.storedUsers()).toEqual([
      { username: 'ronald', passwordHash: 'hashed:ronaldPass1', role: 'admin' },
      {
        username: ADMIN_USERNAME,
        passwordHash: `hashed:${ADMIN_PASSWORD}`,
        role: 'admin',
      },
    ]);
  });

  it('should_change_nothing_when_the_admin_already_exists', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenAStoredUser(
      'admin',
      'anOlderPass1',
    );

    // Act
    const outcome = await seed.whenTheSeedRuns();

    // Assert
    expect(outcome).toBe('unchanged');
    expect(seed.storedUsers()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: 'hashed:anOlderPass1',
        role: 'admin',
      },
    ]);
  });

  it('should_refuse_when_the_username_belongs_to_a_player', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenAStoredUser(
      'player',
      'playerPass1',
    );

    // Act
    const run = seed.whenTheSeedRuns();

    // Assert
    await expect(run).rejects.toEqual(
      new ApplicationError(
        'conflict',
        `"${ADMIN_USERNAME}" already belongs to a player; the seed never promotes a player to admin`,
      ),
    );
    expect(seed.storedUsers()).toEqual([
      {
        username: ADMIN_USERNAME,
        passwordHash: 'hashed:playerPass1',
        role: 'player',
      },
    ]);
  });

  it('should_reject_the_password_when_it_is_shorter_than_8_characters', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenTheCredentials(
      ADMIN_USERNAME,
      'short12',
    );

    // Act
    const run = seed.whenTheSeedRuns();

    // Assert
    await expect(run).rejects.toEqual(
      new ApplicationError(
        'invalid',
        'password must have at least 8 characters',
      ),
    );
    expect(seed.storedUsers()).toEqual([]);
  });

  it.each([
    ['😀😀😀😀', 'password must have at least 8 characters'],
    ['a'.repeat(73), 'password must be at most 72 bytes in UTF-8'],
  ])(
    'should_reject_the_password_when_it_breaks_the_rule (%s)',
    async (password, message) => {
      // Arrange
      const seed = new SeedAdminTestBuilder().givenTheCredentials(
        ADMIN_USERNAME,
        password,
      );

      // Act
      const run = seed.whenTheSeedRuns();

      // Assert
      await expect(run).rejects.toEqual(
        new ApplicationError('invalid', message),
      );
      expect(seed.storedUsers()).toEqual([]);
    },
  );

  it('should_reject_the_username_when_it_breaks_the_username_rule', async () => {
    // Arrange
    const seed = new SeedAdminTestBuilder().givenTheCredentials(
      'no spaces',
      ADMIN_PASSWORD,
    );

    // Act
    const run = seed.whenTheSeedRuns();

    // Assert
    await expect(run).rejects.toEqual(
      new ApplicationError(
        'invalid',
        'username must be 3-20 characters: ASCII letters, digits and underscore',
      ),
    );
    expect(seed.storedUsers()).toEqual([]);
  });
});
