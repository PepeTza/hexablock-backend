import { ValidationError } from 'class-validator';

export interface FieldProblem {
  readonly path: readonly string[];
  readonly constraint: string;
  readonly message: string;
}

/** Object Mother for the field tree that class-validator reports. */
export class ValidationErrorMother {
  static aFieldProblem(
    problem: FieldProblem = {
      path: ['username'],
      constraint: 'isLength',
      message: 'username must be between 3 and 20 characters',
    },
  ): ValidationError {
    return this.build(problem.path, {
      [problem.constraint]: problem.message,
    });
  }

  private static build(
    path: readonly string[],
    constraints: Record<string, string>,
  ): ValidationError {
    const [property, ...children] = path;
    if (property === undefined || property.length === 0) {
      throw new Error('A validation problem requires a property path');
    }
    return Object.assign(new ValidationError(), {
      property,
      constraints: children.length === 0 ? constraints : {},
      children:
        children.length === 0 ? [] : [this.build(children, constraints)],
    });
  }
}
