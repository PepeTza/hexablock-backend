import { SeedAdminTestAPI } from '../../builders/seed-admin/seed-admin-test-api';

describe('SeedAdminUseCase', () => {
  it('should_create_an_admin_when_the_username_is_free', async () => {
    // Given
    const api = new SeedAdminTestAPI();

    // When
    await api.whenTheSeedRuns();

    // Then
    api.thenTheAdminWasCreated();
  });

  it('should_create_an_admin_when_the_password_has_exactly_8_characters', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenCredentials('kenneth', 'exactly8');

    // When
    await api.whenTheSeedRuns();

    // Then
    api.thenTheAdminWasCreated('kenneth', 'exactly8');
  });

  it.each([
    ['72_utf8_bytes', 'ñ'.repeat(36)],
    ['eight_code_points_with_variation_selectors', '❤️'.repeat(4)],
  ])(
    'should_create_an_admin_when_the_password_is_%s',
    async (_case, password) => {
      // Given
      const api = new SeedAdminTestAPI().givenCredentials('kenneth', password);

      // When
      await api.whenTheSeedRuns();

      // Then
      api.thenTheAdminWasCreated('kenneth', password);
    },
  );

  it('should_create_a_second_admin_when_the_username_differs_from_the_stored_admin', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenAnExistingUser(
      'ronald',
      'admin',
      'ronaldPass1',
    );

    // When
    await api.whenTheSeedRuns();

    // Then
    api.thenBothAdminsWereStored();
  });

  it('should_change_nothing_when_the_admin_already_exists', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenAnExistingUser(
      'kenneth',
      'admin',
      'anOlderPass1',
    );

    // When
    await api.whenTheSeedRuns();

    // Then
    api.thenTheExistingAdminWasUnchanged('anOlderPass1');
  });

  it('should_refuse_without_promoting_when_the_username_belongs_to_a_player', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenAnExistingUser(
      'kenneth',
      'player',
      'playerPass1',
    );

    // When
    await api.whenTheSeedRuns();

    // Then
    api.thenThePlayerWasNotPromoted('playerPass1');
  });

  it('should_reject_without_storing_when_the_password_is_shorter_than_8_characters', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenCredentials('kenneth', 'short12');

    // When
    await api.whenTheSeedRuns();

    // Then
    api
      .thenTheCredentialsAreRejected(
        'invalid',
        'password must have at least 8 characters',
      )
      .thenNoAccountWasStored();
  });

  it.each([
    ['four_emoji', '😀😀😀😀', 'password must have at least 8 characters'],
    [
      'more_than_72_utf8_bytes',
      'a'.repeat(73),
      'password must be at most 72 bytes in UTF-8',
    ],
  ])(
    'should_reject_without_storing_when_the_password_is_%s',
    async (_case, password, message) => {
      // Given
      const api = new SeedAdminTestAPI().givenCredentials('kenneth', password);

      // When
      await api.whenTheSeedRuns();

      // Then
      api
        .thenTheCredentialsAreRejected('invalid', message)
        .thenNoAccountWasStored();
    },
  );

  it('should_reject_without_storing_when_the_username_breaks_its_rule', async () => {
    // Given
    const api = new SeedAdminTestAPI().givenCredentials(
      'no spaces',
      's3cretAdminPass',
    );

    // When
    await api.whenTheSeedRuns();

    // Then
    api
      .thenTheCredentialsAreRejected(
        'invalid',
        'username must be 3-20 characters: ASCII letters, digits and underscore',
      )
      .thenNoAccountWasStored();
  });
});
