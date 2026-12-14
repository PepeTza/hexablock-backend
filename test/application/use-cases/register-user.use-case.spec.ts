import { AccountTestAPI } from '../../builders/account/account-test-api';

describe('RegisterUserUseCase', () => {
  it('should_return_a_session_when_registering_a_new_username', async () => {
    // Given
    const api = new AccountTestAPI().givenCredentials('Ronald_G', 's3cretPass');

    // When
    await api.whenRegistering();

    // Then
    api.thenTheSessionBelongsTo('ronald_g', 'player');
  });

  it('should_store_only_the_hash_when_registering', async () => {
    // Given
    const api = new AccountTestAPI().givenCredentials('ronald_g', 's3cretPass');

    // When
    await api.whenRegistering();

    // Then
    api.thenOnlyThePasswordHashIsStored('s3cretPass');
  });

  it.each([
    ['the minimum character count', 'exactly8'],
    ['72_utf8_bytes', 'ñ'.repeat(36)],
    ['eight_code_points_with_variation_selectors', '❤️'.repeat(4)],
  ])('should_accept_the_password_when_it_is_at_%s', async (_case, password) => {
    // Given
    const api = new AccountTestAPI().givenCredentials('ronald_g', password);

    // When
    await api.whenRegistering();

    // Then
    api.thenOnlyThePasswordHashIsStored(password);
  });

  it('should_reject_with_conflict_when_the_username_is_taken', async () => {
    // Given
    const api = new AccountTestAPI()
      .givenAnExistingPlayer('ronald_g', 's3cretPass')
      .givenCredentials('RONALD_G', 'otherPass1');

    // When
    await api.whenRegistering();

    // Then
    api
      .thenRegistrationIsRejectedAs('conflict', 'username already taken')
      .thenOnlyTheOriginalPlayerRemains('ronald_g', 's3cretPass');
  });

  it('should_expire_the_token_after_ninety_days_when_registering', async () => {
    // Given
    const api = new AccountTestAPI().givenCredentials('ronald_g', 's3cretPass');

    // When
    await api.whenRegistering();

    // Then
    api.thenTheSessionExpiresNinetyDaysAfterNow();
  });

  it('should_lowercase_the_username_when_registering_with_capitals', async () => {
    // Given
    const api = new AccountTestAPI().givenCredentials('Ronald_G', 's3cretPass');

    // When
    await api.whenRegistering();

    // Then
    api.thenTheUsernameIsLowercase();
  });

  it.each([
    ['minimum', 'abc'],
    ['maximum', 'a'.repeat(20)],
  ])(
    'should_accept_the_%s_username_boundary_when_registering',
    async (_case, username) => {
      // Given
      const api = new AccountTestAPI().givenCredentials(username, 's3cretPass');

      // When
      await api.whenRegistering();

      // Then
      api
        .thenTheSessionBelongsTo(username, 'player')
        .thenOnlyThePasswordHashIsStored('s3cretPass');
    },
  );

  it.each([
    ['shorter', 'ab'],
    ['longer', 'a'.repeat(21)],
  ])(
    'should_reject_the_%s_username_when_registering',
    async (_case, username) => {
      // Given
      const api = new AccountTestAPI().givenCredentials(username, 's3cretPass');

      // When
      await api.whenRegistering();

      // Then
      api
        .thenRegistrationIsRejectedAs(
          'invalid',
          'username must be 3-20 characters: ASCII letters, digits and underscore',
        )
        .thenNoAccountWasStored();
    },
  );

  it.each(['ronald g', 'ronald-g', 'peña', 'ronald!', 'Kenneth'])(
    'should_reject_a_username_with_non_ascii_letters_digits_or_underscore_when_registering',
    async (username) => {
      // Given
      const api = new AccountTestAPI().givenCredentials(username, 's3cretPass');

      // When
      await api.whenRegistering();

      // Then
      api
        .thenRegistrationIsRejectedAs(
          'invalid',
          'username must be 3-20 characters: ASCII letters, digits and underscore',
        )
        .thenNoAccountWasStored();
    },
  );

  it.each([
    [
      'too_few_characters',
      'short12',
      'password must have at least 8 characters',
    ],
    ['four_emoji', '😀😀😀😀', 'password must have at least 8 characters'],
    [
      'more_than_72_utf8_bytes',
      'a'.repeat(73),
      'password must be at most 72 bytes in UTF-8',
    ],
  ])(
    'should_reject_the_%s_password_without_storing_an_account_when_registering',
    async (_case, password, message) => {
      // Given
      const api = new AccountTestAPI().givenCredentials('ronald_g', password);

      // When
      await api.whenRegistering();

      // Then
      api
        .thenRegistrationIsRejectedAs('invalid', message)
        .thenNoAccountWasStored();
    },
  );
});
