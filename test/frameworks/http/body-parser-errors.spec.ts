import {
  BodyParserErrorMother,
  BodyParserErrorTestBuilder,
} from '../../builders/body-parser-error-test-builder';

describe('translateBodyParserErrors', () => {
  it('should_answer_400_with_the_fixed_message_when_the_json_is_malformed', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.malformedJson());

    // Assert
    parser.thenItPassesOnAnHttpError(400, 'Malformed JSON body');
  });

  it('should_answer_413_when_the_body_is_too_large', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.tooLarge());

    // Assert
    parser.thenItPassesOnAnHttpError(413, 'Payload too large');
  });

  it('should_answer_415_when_the_charset_is_not_supported', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(
      BodyParserErrorMother.unsupportedCharset(),
    );

    // Assert
    parser.thenItPassesOnAnHttpError(415, 'Unsupported charset');
  });

  it('should_answer_415_when_the_content_encoding_is_not_supported', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(
      BodyParserErrorMother.unsupportedEncoding(),
    );

    // Assert
    parser.thenItPassesOnAnHttpError(415, 'Unsupported content encoding');
  });

  it('should_answer_413_when_the_form_has_too_many_fields', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.tooManyFields());

    // Assert
    parser.thenItPassesOnAnHttpError(413, 'Too many parameters');
  });

  it('should_answer_400_when_the_client_aborts_the_upload', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.abortedUpload());

    // Assert
    parser.thenItPassesOnAnHttpError(400, 'Request aborted');
  });

  it('should_answer_400_when_the_body_size_does_not_match_its_length', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.sizeMismatch());

    // Assert
    parser.thenItPassesOnAnHttpError(
      400,
      'Request size does not match Content-Length',
    );
  });

  it('should_answer_400_when_the_form_is_too_deeply_nested', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();

    // Act
    parser.whenTheBodyParserFailsWith(BodyParserErrorMother.tooDeeplyNested());

    // Assert
    parser.thenItPassesOnAnHttpError(400, 'Form body too deeply nested');
  });

  it('should_pass_the_error_on_unchanged_when_it_is_a_parser_stream_error', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();
    const streamError = BodyParserErrorMother.streamNotReadable();

    // Act
    parser.whenTheBodyParserFailsWith(streamError);

    // Assert
    parser.thenItPassesOn(streamError);
  });

  it('should_pass_the_error_on_unchanged_when_it_is_not_a_body_parser_error', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();
    const other = new Error('socket hang up');

    // Act
    parser.whenTheBodyParserFailsWith(other);

    // Assert
    parser.thenItPassesOn(other);
  });
});
