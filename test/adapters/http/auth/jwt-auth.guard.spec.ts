import {
  INVALID_TOKEN,
  JwtAuthGuardTestBuilder,
  PLAYER_CLAIMS,
} from '../../../builders/jwt-auth-guard-test-builder';

describe('JwtAuthGuard', () => {
  it('should_attach_the_claims_when_the_bearer_token_is_valid', async () => {
    // Arrange
    const guard = new JwtAuthGuardTestBuilder()
      .givenValidToken('good-token')
      .build();

    // Act
    const { allowed, request } = guard.whenGuarding('Bearer good-token');

    // Assert
    await expect(allowed).resolves.toBe(true);
    expect(request.claims).toEqual(PLAYER_CLAIMS);
  });

  it.each(['bearer good-token', 'BEARER good-token'])(
    'should_attach_the_claims_when_the_scheme_is_in_another_case (%s)',
    async (header) => {
      // Arrange (#123): auth schemes are case-insensitive (RFC 7235 §2.1).
      const guard = new JwtAuthGuardTestBuilder()
        .givenValidToken('good-token')
        .build();

      // Act
      const { allowed, request } = guard.whenGuarding(header);

      // Assert
      await expect(allowed).resolves.toBe(true);
      expect(request.claims).toEqual(PLAYER_CLAIMS);
    },
  );

  it('should_reject_when_the_authorization_header_is_missing', async () => {
    // Arrange
    const guard = new JwtAuthGuardTestBuilder().build();

    // Act
    const { allowed, request } = guard.whenGuarding();

    // Assert
    await expect(allowed).rejects.toEqual(INVALID_TOKEN);
    expect(request.claims).toBeUndefined();
  });

  it.each(['Basic good-token', 'good-token', 'Bearer', 'Bearer good-token '])(
    'should_reject_when_the_header_is_not_a_bearer_token (%s)',
    async (header) => {
      // Arrange
      const guard = new JwtAuthGuardTestBuilder()
        .givenValidToken('good-token')
        .build();

      // Act
      const { allowed, request } = guard.whenGuarding(header);

      // Assert
      await expect(allowed).rejects.toEqual(INVALID_TOKEN);
      expect(request.claims).toBeUndefined();
    },
  );

  it('should_reject_when_the_bearer_header_has_an_extra_segment', async () => {
    // Arrange: the token itself is valid; the trailing text is not.
    const guard = new JwtAuthGuardTestBuilder()
      .givenValidToken('good-token')
      .build();

    // Act
    const { allowed, request } = guard.whenGuarding('Bearer good-token extra');

    // Assert
    await expect(allowed).rejects.toEqual(INVALID_TOKEN);
    expect(request.claims).toBeUndefined();
  });
});
