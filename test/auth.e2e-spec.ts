import { AuthE2eTestAPI } from './builders/auth-e2e/auth-e2e-test-api';

describe('Auth (e2e)', () => {
  let api: AuthE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_201_and_a_token_when_registering', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRegisteringWithUppercaseUsername();

    // Then
    api.thenRegistrationSucceededWithNormalizedSession();
  });

  it('should_return_409_when_registering_a_taken_username_in_other_case', async () => {
    // Given
    api = new AuthE2eTestAPI().givenARegisteredUser();

    // When
    await api.whenRegisteringTheSameUsernameInUppercase();

    // Then
    api.thenItReturnsConflictForTakenUsername();
  });

  it('should_return_400_with_details_when_the_password_has_more_than_72_bytes', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRegisteringWithAPasswordOver72Bytes();

    // Then
    api.thenItReturnsBadRequestDetail('password', 'byteLength');
  });

  it('should_return_400_with_details_when_4_emojis_are_fewer_than_8_characters', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRegisteringWithFourEmojisAsPassword();

    // Then
    api.thenItReturnsBadRequestDetail('password', 'minLength');
  });

  it('should_register_when_the_password_has_8_code_points_with_variation_selectors', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRegisteringWithEightCodePointHeartsAsPassword();

    // Then
    api.thenTheStatusIs(201);
  });

  it('should_return_400_with_details_when_the_username_is_one_character_too_long', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRegisteringWithATooLongUsername();

    // Then
    api.thenItReturnsBadRequestDetail('username');
  });

  it('should_return_200_when_logging_in_with_the_right_password', async () => {
    // Given
    api = new AuthE2eTestAPI().givenARegisteredUser();

    // When
    await api.whenLoggingInWithTheRightPassword();

    // Then
    api.thenLoginSucceededForThePlayer();
  });

  it('should_return_401_with_a_generic_message_when_the_password_is_wrong', async () => {
    // Given
    api = new AuthE2eTestAPI().givenARegisteredUser();

    // When
    await api.whenLoggingInWithWrongPasswordAndUnknownUser();

    // Then: both failures look exactly the same to the client.
    api.thenBothLoginFailuresReturnGenericUnauthorized();
  });

  it('should_return_401_when_logging_in_with_the_password_plus_extra_characters', async () => {
    // Given: a 72-byte password, the longest register accepts.
    api = new AuthE2eTestAPI().givenARegisteredUserWithA72BytePassword();

    // When: bcrypt alone would ignore the extra characters and accept it.
    await api.whenLoggingInWithExtraCharactersAppendedToPassword();

    // Then
    api.thenLoginReturnsGenericUnauthorized();
  });

  it('should_return_429_with_retry_after_when_making_a_sixth_login_attempt_in_a_minute', async () => {
    // Given
    api = new AuthE2eTestAPI().givenFiveFailedLoginsForOneUsername();

    // When
    await api.whenLoggingInAgainForThatUsername();

    // Then: no rate-limit headers of the per-IP counter, which still had room.
    api.thenLoginIsRateLimitedWithoutIpHeaders();
  });

  it('should_report_the_per_username_counter_when_a_login_is_not_a_429', async () => {
    // Given (#123): two attempts for one name, one for another, same IP.
    api = new AuthE2eTestAPI().givenTwoFailedLoginsForAnotherUsername();

    // When
    await api.whenLoggingInForANewUsernameWithWrongPassword();

    // Then: the IP has spent 3 attempts, the new name only 1.
    api.thenPerUsernameRateLimitHeadersReportOneUsedAttempt();
  });

  it('should_not_block_another_user_from_the_same_ip_when_one_user_hits_429', async () => {
    // Given: both users log in from the same IP (the test client).
    api = new AuthE2eTestAPI().givenOneUsernameHasHitItsLoginLimit();

    // When
    await api.whenLoggingInForANewUsernameWithWrongPassword();

    // Then: the other user still gets an answer about the password.
    api.thenTheStatusIs(401);
  });

  it('should_return_429_when_the_same_username_is_typed_in_different_cases', async () => {
    // Given: the attempts alternate the case of the same name.
    api = new AuthE2eTestAPI().givenLoginLimitExhaustedWithAlternatingCase();

    // When
    await api.whenLoggingInForThatUsernameInUppercase();

    // Then
    api.thenTheStatusIs(429);
  });

  it('should_return_429_when_one_ip_goes_over_the_per_ip_login_limit', async () => {
    // Given: a new name each time, so only the per-IP limit can stop it.
    api = new AuthE2eTestAPI().givenThePerIpLoginLimitIsExhausted();

    // When
    await api.whenLoggingInWithANewPasswordlessUsername();

    // Then
    api.thenRateLimitedWithRetryAfter();
  });

  it('should_share_one_counter_when_usernames_differ_only_after_the_longest_valid_name', async () => {
    // Given: names longer than the limit, equal in their first 20 characters.
    api = new AuthE2eTestAPI().givenLoginLimitExhaustedForSame20CharPrefix();

    // When
    await api.whenLoggingInAgainForThatUsername();

    // Then: counted as the same name, so the per-name limit applies.
    api.thenTheStatusIs(429);
  });

  it('should_return_401_when_logging_in_with_a_badly_formatted_username', async () => {
    // Given: a name register would reject; login must not explain the rules.
    api = new AuthE2eTestAPI();

    // When
    await api.whenLoggingInWithAMalformedUsername();

    // Then
    api.thenLoginReturnsGenericUnauthorized(true);
  });

  it('should_return_400_when_the_login_body_has_no_password', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenLoggingInWithANewPasswordlessUsername();

    // Then
    api.thenItReturnsBadRequestForMissingPassword();
  });

  it('should_return_200_with_a_new_token_when_refreshing_with_a_valid_token', async () => {
    // Given
    api = new AuthE2eTestAPI().givenARegisteredUser();

    // When
    await api.whenRefreshingWithTheValidToken();

    // Then
    api.thenRefreshReturnedANewTokenForTheUser();
  });

  it('should_return_401_when_refreshing_with_a_tampered_token', async () => {
    // Given
    api = new AuthE2eTestAPI().givenARegisteredUser();

    // When
    await api.whenRefreshingWithATamperedToken();

    // Then
    api.thenRefreshWasRejectedAsInvalidToken();
  });

  it('should_return_429_when_making_a_sixth_registration_from_one_ip_in_a_minute', async () => {
    // Given: invalid bodies still count, since the limit runs before validation.
    api = new AuthE2eTestAPI().givenFiveInvalidRegistrationsFromThisIp();

    // When
    await api.whenRegisteringWithInvalidCredentials();

    // Then
    api.thenRateLimitedWithRetryAfter(false);
  });

  describe('behind a proxy', () => {
    it('should_count_register_limits_per_client_ip_when_behind_a_proxy', async () => {
      // Given: the proxy appends each client's IP.
      api = new AuthE2eTestAPI()
        .givenTrustedProxies(1)
        .givenRegisterLimitExhaustedViaForwardedFor(() => '203.0.113.10');

      // When
      await api.whenTwoClientsRegisterBehindProxy(
        '203.0.113.10',
        '203.0.113.20',
      );

      // Then: only the first client is limited.
      api.thenOnlyTheFirstClientWasRateLimited();
    });

    it('should_count_the_proxy_added_address_when_a_client_prepends_a_fake_one', async () => {
      // Given: the client writes a new fake IP each time; the proxy appends the real one last.
      api = new AuthE2eTestAPI()
        .givenTrustedProxies(1)
        .givenRegisterLimitExhaustedViaForwardedFor(
          (n) => `198.51.100.${n}, 203.0.113.10`,
        );

      // When
      await api.whenRegisteringViaForwardedFor('198.51.100.99, 203.0.113.10');

      // Then: counted against the real IP, so the fake ones do not help.
      api.thenTheStatusIs(429);
    });

    it('should_not_block_another_ip_when_one_ip_hits_the_login_ip_limit', async () => {
      // Given: one client tries a new name each time until its IP is limited.
      api = new AuthE2eTestAPI()
        .givenTrustedProxies(1)
        .givenLoginIpLimitExhaustedViaForwardedFor(() => '203.0.113.10');

      // When
      await api.whenTwoClientsLogInBehindProxy('203.0.113.10', '203.0.113.20');

      // Then: only the first client is limited.
      api.thenOnlyTheFirstClientWasRateLimited();
    });

    it('should_count_one_ipv6_block_as_one_ip_when_enforcing_the_login_ip_limit', async () => {
      // Given: one client changes its address inside its /64 on every try.
      api = new AuthE2eTestAPI()
        .givenTrustedProxies(1)
        .givenLoginIpLimitExhaustedViaForwardedFor(
          (n) => `2001:db8::${n.toString(16)}`,
        );

      // When
      await api.whenLoggingInViaForwardedFor('2001:db8::ff');

      // Then: every address of the block shares the per-IP counter.
      api.thenTheStatusIs(429);
    });

    it('should_ignore_x_forwarded_for_when_no_proxy_is_trusted', async () => {
      // Given: the default app trusts no proxy; a client fakes its IP.
      api = new AuthE2eTestAPI().givenRegisterLimitExhaustedViaForwardedFor(
        (n) => `198.51.100.${n}`,
      );

      // When
      await api.whenRegisteringViaForwardedFor('198.51.100.99');

      // Then: every attempt counted against the real connection.
      api.thenTheStatusIs(429);
    });
  });

  it('should_return_401_when_refreshing_without_a_token', async () => {
    // Given
    api = new AuthE2eTestAPI();

    // When
    await api.whenRefreshingWithoutAToken();

    // Then
    api.thenRefreshWasRejectedAsInvalidToken();
  });
});
