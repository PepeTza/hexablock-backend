import { readAdminSeedEnv } from '../../../src/frameworks/seed/admin-seed-env';

describe('readAdminSeedEnv', () => {
  it('should_return_the_credentials_when_both_variables_are_set', () => {
    // Arrange
    const env = { ADMIN_USERNAME: 'kenneth', ADMIN_PASSWORD: 's3cretPass' };

    // Act
    const credentials = readAdminSeedEnv(env);

    // Assert
    expect(credentials).toEqual({
      username: 'kenneth',
      password: 's3cretPass',
    });
  });

  it.each([
    { missing: 'ADMIN_USERNAME', env: { ADMIN_PASSWORD: 's3cretPass' } },
    { missing: 'ADMIN_PASSWORD', env: { ADMIN_USERNAME: 'kenneth' } },
    {
      missing: 'ADMIN_PASSWORD',
      env: { ADMIN_USERNAME: 'kenneth', ADMIN_PASSWORD: '' },
    },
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
