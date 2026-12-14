import { ValidationExceptionTestAPI } from '../../../builders/validation-exception/validation-exception-test-api';

describe('toValidationException', () => {
  it('should_answer_400_with_the_first_message_and_a_detail_per_problem_when_multiple_fields_are_invalid', () => {
    // Given
    const api = new ValidationExceptionTestAPI()
      .givenAProblem(
        ['username'],
        'isLength',
        'username must be between 3 and 20 characters',
      )
      .givenAProblem(['password'], 'isString', 'password must be a string');

    // When
    api.whenTheValidationProblemsAreTranslated();

    // Then
    api.thenTheExceptionExplains(
      'username must be between 3 and 20 characters',
      [
        { field: 'username', issue: 'length' },
        { field: 'password', issue: 'string' },
      ],
    );
  });

  it('should_report_the_full_field_path_when_the_problem_is_nested', () => {
    // Given
    const api = new ValidationExceptionTestAPI().givenAProblem(
      ['moves', '0', 'x'],
      'isInt',
      'x must be an integer',
    );

    // When
    api.whenTheValidationProblemsAreTranslated();

    // Then
    api.thenTheExceptionNamesTheField('moves.0.x', 'int');
  });

  it('should_use_a_generic_message_when_no_constraint_has_one', () => {
    // Given
    const api = new ValidationExceptionTestAPI().givenNoValidationProblems();

    // When
    api.whenTheValidationProblemsAreTranslated();

    // Then
    api.thenTheExceptionUsesTheGenericMessage();
  });
});

describe('issueOf', () => {
  it.each([
    ['length', 'isLength', 'length'],
    ['not_empty', 'isNotEmpty', 'notEmpty'],
    ['minimum', 'min', 'min'],
    ['custom', 'island', 'island'],
    ['whitelist', 'whitelistValidation', 'notAllowed'],
  ])(
    'should_return_the_contract_issue_when_the_constraint_is_%s',
    (_case, constraint, issue) => {
      // Given
      const api = new ValidationExceptionTestAPI().givenAConstraintNamed(
        constraint,
      );

      // When
      api.whenTheConstraintIsTranslated();

      // Then
      api.thenTheIssueIs(issue);
    },
  );
});
