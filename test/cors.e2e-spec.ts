import {
  CorsE2eTestAPI,
  OTHER_ORIGIN,
  PANEL_ORIGIN,
} from './builders/cors-e2e/cors-e2e-test-api';

describe('CORS (e2e)', () => {
  let api: CorsE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_allow_the_preflight_when_the_origin_is_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenAPreflightIsSentFrom(
      PANEL_ORIGIN,
      'Authorization, Content-Type',
    );

    // Then
    api.thenThePreflightAllows(PANEL_ORIGIN);
  });

  it('should_allow_the_request_when_the_origin_is_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenHealthIsRequestedFrom(PANEL_ORIGIN);

    // Then
    api.thenTheResponseHasStatusAndAllowsOrigin(200, PANEL_ORIGIN);
  });

  it('should_keep_the_cors_header_when_the_body_cannot_be_read', async () => {
    // Given: the admin panel must be able to read the contract's 400.
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenMalformedJsonIsPostedToLoginFrom(PANEL_ORIGIN);

    // Then
    api.thenTheResponseHasStatusAndAllowsOrigin(400, PANEL_ORIGIN);
  });

  it('should_send_no_cors_header_when_the_origin_is_not_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenHealthIsRequestedFrom(OTHER_ORIGIN);

    // Then
    api.thenNoAllowOriginHeaderIsSent();
  });

  it('should_send_no_allow_origin_on_preflight_when_the_origin_is_not_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenAPreflightIsSentFrom(OTHER_ORIGIN);

    // Then
    api.thenNoAllowOriginHeaderIsSent();
  });

  it('should_tag_the_preflight_with_a_request_id_when_the_origin_is_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenConfiguredOrigins([PANEL_ORIGIN]);

    // When
    await api.whenAPreflightIsSentFrom(PANEL_ORIGIN);

    // Then
    api.thenARequestIdHeaderIsPresent();
  });

  it('should_not_answer_the_preflight_when_no_origin_is_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenNoConfiguredOrigins();

    // When
    await api.whenAPreflightIsSentFrom(PANEL_ORIGIN);

    // Then
    api.thenNoPreflightHeadersAreSent();
  });

  it('should_send_no_cors_header_when_no_origin_is_configured', async () => {
    // Given
    api = new CorsE2eTestAPI().givenNoConfiguredOrigins();

    // When
    await api.whenHealthIsRequestedFrom(PANEL_ORIGIN);

    // Then
    api.thenNoAllowOriginHeaderIsSent();
  });
});
