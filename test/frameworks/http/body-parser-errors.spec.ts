import { BodyParserErrorsTestAPI } from '../../builders/body-parser-errors/body-parser-errors-test-api';

describe('translateBodyParserErrors', () => {
  it.each([
    ['malformed_json', 400, 'Malformed JSON body'],
    ['too_large', 413, 'Payload too large'],
    ['unsupported_charset', 415, 'Unsupported charset'],
    ['unsupported_encoding', 415, 'Unsupported content encoding'],
    ['too_many_fields', 413, 'Too many parameters'],
    ['aborted_upload', 400, 'Request aborted'],
    ['size_mismatch', 400, 'Request size does not match Content-Length'],
    ['too_deeply_nested', 400, 'Form body too deeply nested'],
  ] as const)(
    'should_forward_the_contract_error_when_the_body_parser_reports_%s',
    (kind, status, message) => {
      // Given
      const api = new BodyParserErrorsTestAPI().givenTheFailure(kind);

      // When
      api.whenTheFailureIsTranslated();

      // Then
      api.thenTheContractErrorIsForwarded(status, message);
    },
  );

  it.each(['unreadable_stream', 'unrelated_error'] as const)(
    'should_forward_the_original_error_when_the_failure_is_an_%s',
    (kind) => {
      // Given
      const api = new BodyParserErrorsTestAPI().givenTheFailure(kind);

      // When
      api.whenTheFailureIsTranslated();

      // Then
      api.thenTheOriginalErrorIsForwarded();
    },
  );
});
