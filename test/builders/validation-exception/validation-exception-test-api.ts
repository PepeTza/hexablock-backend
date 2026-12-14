import type { BadRequestException } from '@nestjs/common';

import type { ErrorDetail } from '../../../src/adapters/http/errors/error-response';
import {
  issueOf,
  toValidationException,
} from '../../../src/adapters/http/validation/validation-exception';
import {
  type FieldProblem,
  ValidationErrorMother,
} from './validation-error-mother';

/** Testing API for translating validation failures into the client contract. */
export class ValidationExceptionTestAPI {
  private problems: FieldProblem[] = [];
  private constraint = '';
  private issue: string | undefined;
  private exception: BadRequestException | undefined;

  givenAProblem(
    path: readonly string[],
    constraint: string,
    message: string,
  ): this {
    this.problems.push({ path, constraint, message });
    return this;
  }

  givenNoValidationProblems(): this {
    this.problems = [];
    return this;
  }

  givenAConstraintNamed(constraint: string): this {
    this.constraint = constraint;
    return this;
  }

  whenTheValidationProblemsAreTranslated(): this {
    const errors = this.problems.map((problem) =>
      ValidationErrorMother.aFieldProblem(problem),
    );
    this.exception = toValidationException(errors);
    return this;
  }

  whenTheConstraintIsTranslated(): this {
    this.issue = issueOf(this.constraint);
    return this;
  }

  thenTheExceptionExplains(
    message: string,
    details: readonly ErrorDetail[],
  ): this {
    expect(this.exception?.getStatus()).toBe(400);
    expect(this.exception?.getResponse()).toEqual({ message, details });
    return this;
  }

  thenTheExceptionNamesTheField(field: string, issue: string): this {
    expect(this.exception?.getResponse()).toMatchObject({
      details: [{ field, issue }],
    });
    return this;
  }

  thenTheExceptionUsesTheGenericMessage(): this {
    expect(this.exception?.getResponse()).toEqual({
      message: 'Invalid request body',
      details: [],
    });
    return this;
  }

  thenTheIssueIs(issue: string): this {
    expect(this.issue).toBe(issue);
    return this;
  }
}
