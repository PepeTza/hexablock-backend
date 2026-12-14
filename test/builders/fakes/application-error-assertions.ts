import { ApplicationError } from '../../../src/application/errors/application-error';
import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';

/** Checks the public error category and message of a failed use-case result. */
export function expectApplicationError(
  error: unknown,
  kind: ApplicationErrorKind,
  message: string,
): void {
  expect(error).toBeInstanceOf(ApplicationError);
  if (error instanceof ApplicationError) {
    expect(error.kind).toBe(kind);
    expect(error.message).toBe(message);
  }
}
