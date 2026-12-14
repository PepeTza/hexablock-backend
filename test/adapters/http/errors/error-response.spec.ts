import { ErrorResponseTestAPI } from '../../../builders/error-response/error-response-test-api';

describe('toErrorResponse', () => {
  it('should_answer_generic_500_without_detail_when_the_error_is_unexpected', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenAnUnexpectedError(
      'SELECT password_hash FROM users failed',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api
      .thenTheResponseIsTheGenericInternalServerError()
      .thenTheResponseDoesNotReveal('password_hash');
  });

  it('should_return_400_when_the_application_error_is_invalid', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenAnApplicationError(
      'invalid',
      'unknown levelId for this game',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseIs(400, 'Bad Request', 'unknown levelId for this game');
  });

  it('should_return_409_when_the_application_error_is_a_conflict', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenAnApplicationError(
      'conflict',
      'Username already taken',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseIs(409, 'Conflict', 'Username already taken');
  });

  it('should_return_the_contract_409_when_prisma_reports_a_unique_violation', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenADatabaseFailure(
      'duplicate_username',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api
      .thenTheResponseIs(409, 'Conflict', 'Resource already exists')
      .thenTheResponseDoesNotReveal('users');
  });

  it('should_return_the_contract_404_when_prisma_reports_a_missing_record', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenADatabaseFailure(
      'missing_level',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api
      .thenTheResponseIs(404, 'Not Found', 'Resource not found')
      .thenTheResponseDoesNotReveal('levels');
  });

  it('should_answer_generic_500_when_the_prisma_error_is_not_mapped', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenADatabaseFailure('foreign_key');

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseHidesItsMessageBehindStatus(500);
  });

  it('should_keep_status_and_message_when_the_error_is_an_http_exception', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenANotFoundException(
      'Level not found',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseIs(404, 'Not Found', 'Level not found');
  });

  it('should_keep_the_details_when_an_http_exception_carries_them', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenARequestWithErrorDetails([
      { field: 'username', issue: 'length' },
    ]);

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseKeepsTheseDetails([
      { field: 'username', issue: 'length' },
    ]);
  });

  it('should_send_only_field_and_issue_when_a_detail_has_extra_properties', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenARequestWithErrorDetails([
      { field: 'username', issue: 'length', hint: 'min 3' },
    ]);

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseOnlySendsTheseDetailFields([
      { field: 'username', issue: 'length' },
    ]);
  });

  it('should_omit_the_details_when_an_http_exception_carries_details_that_are_not_a_list', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenARequestWithErrorDetails(
      'username is too short',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseIs(400, 'Bad Request', 'Invalid request');
  });

  it.each([
    ['missing_an_issue', [{ field: 'username' }]],
    ['using_a_non_text_field', [{ field: 7, issue: 'length' }]],
    ['not_an_object', ['username']],
  ])('should_omit_the_details_when_a_detail_is_%s', (_case, details) => {
    // Given
    const api = new ErrorResponseTestAPI().givenARequestWithErrorDetails(
      details,
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseHasNoDetails();
  });

  it('should_hide_the_message_when_an_http_exception_is_a_server_error', () => {
    // Given
    const api = new ErrorResponseTestAPI().givenAnHttpException(
      502,
      'Connection to db.internal:5432 refused',
    );

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenTheResponseHidesItsMessageBehindStatus(502);
  });

  it('should_include_the_request_id_when_any_error_is_translated', () => {
    // Given
    const api = new ErrorResponseTestAPI()
      .givenAnUnexpectedError('boom')
      .givenAnApplicationError('forbidden', 'Admin role required')
      .givenANotFoundException();

    // When
    api.whenTheErrorsAreTranslated();

    // Then
    api.thenEachResponseCarriesTheRequestId();
  });
});
