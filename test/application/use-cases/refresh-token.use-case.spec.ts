import { ApplicationError } from '../../../src/application/errors/application-error';
import { AuthTestBuilder } from '../../builders/auth-test-builder';

describe('RefreshTokenUseCase', () => {
  it('should_issue_a_new_token_with_the_current_role_when_refreshing', async () => {
    // Arrange: the only user is now an administrator.
    const auth = new AuthTestBuilder()
      .givenAdmin('ronald_g', 's3cretPass')
      .build();

    // Act
    const session = await auth.whenRefreshing('user-1');

    // Assert
    expect(session.accessToken).toBe('token-1');
    expect(auth.issuedTokens()[0]?.claims.role).toBe('admin');
  });

  it('should_throw_unauthorized_when_refreshing_for_a_user_that_no_longer_exists', async () => {
    // Arrange
    const auth = new AuthTestBuilder()
      .givenAdmin('ronald_g', 's3cretPass')
      .build();

    // Act
    const refresh = auth.whenRefreshing('deleted-user');

    // Assert
    await expect(refresh).rejects.toEqual(
      new ApplicationError('unauthorized', 'invalid or expired token'),
    );
  });
});
