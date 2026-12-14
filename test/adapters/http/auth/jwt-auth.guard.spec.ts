import { JwtAuthGuardTestAPI } from '../../../builders/jwt-auth-guard/jwt-auth-guard-test-api';

describe('JwtAuthGuard', () => {
  it('should_attach_the_claims_when_the_bearer_token_is_valid', async () => {
    // Given
    const api = new JwtAuthGuardTestAPI()
      .givenAValidToken()
      .givenAnAuthorizationHeader('bearer');

    // When
    await api.whenTheRequestIsGuarded();

    // Then
    api.thenThePlayerClaimsAreAttached();
  });

  it.each(['lowercase_bearer', 'uppercase_bearer'] as const)(
    'should_attach_the_claims_when_the_authorization_scheme_is_%s',
    async (header) => {
      // Given
      const api = new JwtAuthGuardTestAPI()
        .givenAValidToken()
        .givenAnAuthorizationHeader(header);

      // When
      await api.whenTheRequestIsGuarded();

      // Then
      api.thenThePlayerClaimsAreAttached();
    },
  );

  it('should_reject_when_the_authorization_header_is_missing', async () => {
    // Given
    const api = new JwtAuthGuardTestAPI().givenNoAuthorizationHeader();

    // When
    await api.whenTheRequestIsGuarded();

    // Then
    api.thenTheRequestIsRejectedWithoutClaims();
  });

  it.each(['basic', 'token_only', 'scheme_only', 'trailing_space'] as const)(
    'should_reject_when_the_authorization_header_contains_%s',
    async (header) => {
      // Given
      const api = new JwtAuthGuardTestAPI()
        .givenAValidToken()
        .givenAnAuthorizationHeader(header);

      // When
      await api.whenTheRequestIsGuarded();

      // Then
      api.thenTheRequestIsRejectedWithoutClaims();
    },
  );

  it('should_reject_when_the_bearer_header_has_an_extra_segment', async () => {
    // Given
    const api = new JwtAuthGuardTestAPI()
      .givenAValidToken()
      .givenAnAuthorizationHeader('extra_segment');

    // When
    await api.whenTheRequestIsGuarded();

    // Then
    api.thenTheRequestIsRejectedWithoutClaims();
  });
});
