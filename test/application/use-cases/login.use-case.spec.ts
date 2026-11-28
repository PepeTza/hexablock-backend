import { ApplicationError } from '../../../src/application/errors/application-error';
import { InvalidUsernameError } from '../../../src/domain/user/username';
import { AuthTestBuilder } from '../../builders/auth-test-builder';

describe('LoginUseCase', () => {
  it('should_return_a_session_when_the_credentials_are_right', async () => {
    // Arrange
    const auth = new AuthTestBuilder()
      .givenPlayer('ronald_g', 's3cretPass')
      .build();

    // Act
    const session = await auth.whenLoggingIn('Ronald_G', 's3cretPass');

    // Assert
    expect(session.accessToken).toBe('token-1');
    expect(session.user).toEqual({
      id: 'user-1',
      username: 'ronald_g',
      role: 'player',
    });
  });

  it.each([
    ['the user does not exist', 'nobody_here', 's3cretPass'],
    ['the password is wrong', 'ronald_g', 'wrongPass1'],
    ['the name breaks the format', 'ro', 's3cretPass'],
  ])(
    'should_throw_the_same_unauthorized_error_when_the_user_does_not_exist_or_the_password_is_wrong (%s)',
    async (_case, username, password) => {
      // Arrange
      const auth = new AuthTestBuilder()
        .givenPlayer('ronald_g', 's3cretPass')
        .build();

      // Act
      const login = auth.whenLoggingIn(username, password);

      // Assert
      await expect(login).rejects.toEqual(
        new ApplicationError('unauthorized', 'invalid username or password'),
      );
      // A password is always compared, so the time spent is the same.
      expect(auth.passwordComparisons()).toBe(1);
    },
  );

  it('should_surface_the_error_when_a_stored_username_is_corrupt', async () => {
    // Arrange: the repository fails to rebuild a stored row.
    const corrupt = new InvalidUsernameError();
    const auth = new AuthTestBuilder()
      .givenPlayer('ronald_g', 's3cretPass')
      .givenUnreadableStoredUsers(corrupt)
      .build();

    // Act
    const login = auth.whenLoggingIn('ronald_g', 's3cretPass');

    // Assert: corrupt data is an error, not a hidden "wrong password".
    await expect(login).rejects.toBe(corrupt);
  });
});
