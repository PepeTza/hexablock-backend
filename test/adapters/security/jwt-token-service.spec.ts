import { JwtTokenServiceTestAPI } from '../../builders/jwt-token-service/jwt-token-service-test-api';

describe('JwtTokenService', () => {
  it('should_preserve_the_claims_and_expiry_when_a_token_is_issued', async () => {
    // Given
    const api = new JwtTokenServiceTestAPI().givenASessionValidFor(60);

    // When
    await api.whenTheTokenIsIssued();

    // Then
    api.thenTheTokenContainsTheSessionClaims();
  });

  it.each([
    'expired',
    'tampered',
    'signed_with_another_secret',
    'carrying_an_unknown_role',
    'missing_expiry',
    'signed_with_an_unexpected_algorithm',
    'carrying_a_string_payload',
    'malformed',
  ] as const)('should_reject_the_token_when_it_is_%s', async (condition) => {
    // Given
    const api = new JwtTokenServiceTestAPI().givenAnInvalidToken(condition);

    // When
    await api.whenTheTokenIsVerified();

    // Then
    api.thenTheTokenIsUnauthorized();
  });
});
