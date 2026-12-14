import { ErrorsE2eTestAPI } from './builders/errors-e2e/errors-e2e-test-api';

describe('Error responses (e2e)', () => {
  let api: ErrorsE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_generic_500_with_request_id_when_an_unexpected_error_happens', async () => {
    // Given
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenAnUnexpectedErrorRouteIsRequested();

    // Then
    api.thenItReturnsGenericInternalErrorWithoutLeakingDetails();
  });

  it('should_log_the_detail_and_stack_under_the_request_id_when_a_500_happens', async () => {
    // Given (#123): api-contracts §1, the detail goes only to the log.
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenAnUnexpectedErrorRouteIsRequested();

    // Then
    api.thenTheInternalErrorDetailAndStackWereLogged();
  });

  it('should_write_no_error_line_when_the_answer_is_a_4xx', async () => {
    // Given (#123): only its access line.
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenAMissingRouteIsRequested();

    // Then
    api.thenNoErrorLineWasLoggedForThe404();
  });

  it('should_ignore_the_request_id_when_the_client_sends_one', async () => {
    // Given (#123): api-contracts §1, the server always makes its own id.
    api = new ErrorsE2eTestAPI().givenAClientRequestId('chosen-by-the-client');

    // When
    await api.whenAMissingRouteIsRequested();

    // Then
    api.thenTheServerIssuedItsOwnRequestIdInsteadOf('chosen-by-the-client');
  });

  it('should_return_404_in_the_contract_format_when_the_route_does_not_exist', async () => {
    // Given
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenAMissingRouteIsRequested();

    // Then
    api.thenItReturnsContractNotFound();
  });

  it('should_send_x_request_id_and_hide_x_powered_by_when_answering_a_request', async () => {
    // Given
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenHealthIsRequested();

    // Then
    api.thenRequestIdIsSentAndPoweredByIsHidden();
  });

  it('should_log_the_401_with_its_request_id_when_the_token_is_missing', async () => {
    // Given
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenProtectedProgressIsRequestedWithoutToken();

    // Then
    api
      .thenTheStatusIs(401)
      .thenTheAccessLogRecorded('GET /api/v1/progress', 401);
  });

  it('should_log_the_404_with_its_request_id_when_the_route_does_not_exist', async () => {
    // Given
    api = new ErrorsE2eTestAPI();

    // When
    await api.whenAMissingRouteIsRequested(
      '/api/v1/no-such-route?token=secret',
    );

    // Then
    api.thenTheAccessLogRecorded('GET /api/v1/no-such-route', 404);
  });

  it('should_return_the_fixed_400_and_log_it_when_the_json_is_malformed', async () => {
    // Given
    api = new ErrorsE2eTestAPI().givenMalformedLoginJson();

    // When
    await api.whenTheRawBodyIsPostedToLogin();

    // Then
    api
      .thenItReturnsFixedMalformedJsonErrorWithoutLeakingInput()
      .thenTheAccessLogRecorded('POST /api/v1/auth/login', 400);
  });

  it('should_return_415_and_log_it_when_the_charset_is_not_supported', async () => {
    // Given
    api = new ErrorsE2eTestAPI().givenALatin1LoginBody();

    // When
    await api.whenTheRawBodyIsPostedToLogin();

    // Then
    api
      .thenItReturnsUnsupportedCharsetError()
      .thenTheAccessLogRecorded('POST /api/v1/auth/login', 415);
  });

  it('should_return_400_and_log_it_when_the_form_is_too_deeply_nested', async () => {
    // Given
    api = new ErrorsE2eTestAPI().givenADeeplyNestedFormBody();

    // When
    await api.whenTheRawBodyIsPostedToLogin();

    // Then
    api
      .thenItReturnsDeeplyNestedFormError()
      .thenTheAccessLogRecorded('POST /api/v1/auth/login', 400);
  });

  it('should_return_413_when_the_body_is_too_large', async () => {
    // Given
    api = new ErrorsE2eTestAPI().givenAnOversizedLoginBody();

    // When
    await api.whenTheRawBodyIsPostedToLogin();

    // Then
    api.thenItReturnsPayloadTooLargeError();
  });
});
