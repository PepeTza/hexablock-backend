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

  it('should_pass_any_other_error_through_unchanged', () => {
    // Arrange
    const parser = new BodyParserErrorTestBuilder();
    const other = new Error('socket hang up');

    // Act
    parser.whenTheBodyParserFailsWith(other);

    // Assert
    parser.thenItPassesOn(other);
  });
});
