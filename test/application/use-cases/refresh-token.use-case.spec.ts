import { AccountTestAPI } from '../../builders/account/account-test-api';

describe('RefreshTokenUseCase', () => {
  it('should_issue_a_new_token_with_the_current_role_when_refreshing', async () => {
    // Given
    const api = new AccountTestAPI()
      .givenAnExistingAdmin('ronald_g', 's3cretPass')
      .givenTheTokenBelongsToAnExistingUser();

    // When
    await api.whenRefreshing();

    // Then
    api.thenTheRefreshedSessionUsesTheCurrentRole('admin');
  });

  it('should_reject_as_unauthorized_when_the_user_no_longer_exists', async () => {
    // Given
    const api = new AccountTestAPI().givenTheTokenBelongsToADeletedUser();

    // When
    await api.whenRefreshing();

    // Then
    api.thenRefreshIsRejectedAsUnauthorized();
  });
});
