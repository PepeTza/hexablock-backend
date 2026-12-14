import { AdminSeedEnvironmentTestAPI } from '../../builders/admin-seed-env/admin-seed-environment-test-api';

describe('readAdminSeedEnv', () => {
  it('should_return_the_database_and_credentials_when_every_variable_is_set', () => {
    // Given
    const api = new AdminSeedEnvironmentTestAPI().givenAllRequiredVariables();

    // When
    api.whenTheSeedEnvironmentIsRead();

    // Then
    api.thenTheDatabaseAndCredentialsAreRead();
  });

  it('should_read_the_connect_timeout_when_the_seed_sets_it', () => {
    // Given
    const api = new AdminSeedEnvironmentTestAPI().givenTheConnectTimeout(
      '3000',
    );

    // When
    api.whenTheSeedEnvironmentIsRead();

    // Then
    api.thenTheConnectTimeoutIs(3000);
  });

  it('should_reject_the_seed_when_the_connect_timeout_is_invalid', () => {
    // Given
    const api = new AdminSeedEnvironmentTestAPI().givenTheConnectTimeout('0');

    // When
    api.whenTheSeedEnvironmentIsRead();

    // Then
    api.thenTheConnectTimeoutIsRejected();
  });

  it.each([
    ['the_database_url_is_missing', 'DATABASE_URL', undefined],
    ['the_admin_username_is_missing', 'ADMIN_USERNAME', undefined],
    ['the_admin_password_is_missing', 'ADMIN_PASSWORD', undefined],
    ['the_admin_password_is_empty', 'ADMIN_PASSWORD', ''],
  ] as const)(
    'should_name_the_required_variable_when_%s',
    (_condition, name, value) => {
      // Given
      const api = new AdminSeedEnvironmentTestAPI().givenTheRequiredVariable(
        name,
        value,
      );

      // When
      api.whenTheSeedEnvironmentIsRead();

      // Then
      api.thenTheRequiredVariableIsNamed(name);
    },
  );
});
