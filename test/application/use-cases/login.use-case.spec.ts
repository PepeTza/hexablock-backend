import { AccountTestAPI } from '../../builders/account/account-test-api';

describe('LoginUseCase', () => {
  it('should_return_a_session_when_the_credentials_are_right', async () => {
    // Given
    const api = new AccountTestAPI()
      .givenAnExistingPlayer('ronald_g', 's3cretPass')
      .givenCredentials('Ronald_G', 's3cretPass');

    // When
    await api.whenLoggingIn();

    // Then
    api.thenTheSessionBelongsTo('ronald_g', 'player');
  });

  it.each([
    ['the_user_does_not_exist', 'nobody_here', 's3cretPass', 'missing'],
    ['the_password_is_wrong', 'ronald_g', 'wrongPass1', 'stored'],
    ['the_name_breaks_the_format', 'ro', 's3cretPass', 'missing'],
  ] as const)(
    'should_return_the_same_unauthorized_error_when_%s',
    async (_case, username, password, storedHash) => {
      // Given
      const api = new AccountTestAPI()
        .givenAnExistingPlayer('ronald_g', 's3cretPass')
        .givenCredentials(username, password);

      // When
      await api.whenLoggingIn();

      // Then
      api
        .thenLoginIsRejectedAsUnauthorized()
        .thenThePasswordComparisonUsed(storedHash);
    },
  );

  it('should_surface_the_error_when_a_stored_username_is_corrupt', async () => {
    // Given
    const api = new AccountTestAPI()
      .givenAnExistingPlayer('ronald_g', 's3cretPass')
      .givenStoredUserDataCannotBeRead()
      .givenCredentials('ronald_g', 's3cretPass');

    // When
    await api.whenLoggingIn();

    // Then
    api.thenTheStoredUsernameErrorIsVisible();
  });
});
