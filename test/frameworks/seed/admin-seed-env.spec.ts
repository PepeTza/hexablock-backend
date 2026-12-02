import { readAdminSeedEnv } from '../../../src/frameworks/seed/admin-seed-env';

const DATABASE_URL =
  'postgresql://hexablock:hexablock@localhost:5433/hexablock';

/** Every variable the seed needs, all set. */
const COMPLETE = {
  DATABASE_URL,
  ADMIN_USERNAME: 'kenneth',
  ADMIN_PASSWORD: 's3cretPass',
};

describe('readAdminSeedEnv', () => {
  it('should_return_the_database_and_credentials_when_every_variable_is_set', () => {
    // Arrange
    const env = COMPLETE;

    // Act
    const seedEnv = readAdminSeedEnv(env);

    // Assert
    expect(seedEnv).toEqual({
      databaseUrl: DATABASE_URL,
      credentials: { username: 'kenneth', password: 's3cretPass' },
    });
  });

  it.each([
    { missing: 'DATABASE_URL', env: { ...COMPLETE, DATABASE_URL: undefined } },
    {
      missing: 'ADMIN_USERNAME',
      env: { ...COMPLETE, ADMIN_USERNAME: undefined },
    },
    {
      missing: 'ADMIN_PASSWORD',
      env: { ...COMPLETE, ADMIN_PASSWORD: undefined },
    },
    { missing: 'ADMIN_PASSWORD', env: { ...COMPLETE, ADMIN_PASSWORD: '' } },
  ])(
    'should_name_the_missing_variable_when_it_is_not_set: $missing',
    ({ missing, env }) => {
      // Arrange: the env of the case

      // Act
      const read = () => readAdminSeedEnv(env);

      // Assert
      expect(read).toThrow(
        new Error(`${missing} is required to seed the first admin`),
      );
    },
  );
});
