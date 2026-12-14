import {
  type ErrorDetail,
  type ErrorResponse,
  toErrorResponse,
} from '../../../src/adapters/http/errors/error-response';
import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import {
  type DatabaseFailure,
  type ErrorCondition,
  ErrorResponseMother,
} from './error-response-mother';

const REQUEST_ID = '6f1c2a9e-0000-4000-8000-000000000001';
const GENERIC_MESSAGE = 'Unexpected error';

/** Testing API for how the error adapter serializes failures for clients. */
export class ErrorResponseTestAPI {
  private conditions: ErrorCondition[] = [];
  private bodies: ErrorResponse[] = [];

  givenAnUnexpectedError(message: string): this {
    this.conditions.push({ kind: 'unexpected', message });
    return this;
  }

  givenAnApplicationError(
    category: ApplicationErrorKind,
    message: string,
  ): this {
    this.conditions.push({ kind: 'application', category, message });
    return this;
  }

  givenADatabaseFailure(failure: DatabaseFailure): this {
    this.conditions.push({ kind: 'database', failure });
    return this;
  }

  givenANotFoundException(message?: string): this {
    this.conditions.push({ kind: 'not-found', message });
    return this;
  }

  givenAnHttpException(status: number, message: string): this {
    this.conditions.push({ kind: 'http', status, message });
    return this;
  }

  givenARequestWithErrorDetails(details: unknown): this {
    this.conditions.push({
      kind: 'http-with-details',
      message: 'Invalid request',
      details,
    });
    return this;
  }

  whenTheErrorsAreTranslated(): this {
    this.bodies = this.conditions.map((condition) =>
      toErrorResponse(ErrorResponseMother.anError(condition), REQUEST_ID),
    );
    return this;
  }

  thenTheResponseIs(statusCode: number, error: string, message: string): this {
    expect(this.bodies).toEqual([
      { statusCode, error, message, requestId: REQUEST_ID },
    ]);
    return this;
  }

  thenTheResponseIsTheGenericInternalServerError(): this {
    return this.thenTheResponseIs(
      500,
      'Internal Server Error',
      GENERIC_MESSAGE,
    );
  }

  thenTheResponseHidesItsMessageBehindStatus(statusCode: number): this {
    expect(this.bodies[0]?.statusCode).toBe(statusCode);
    expect(this.bodies[0]?.message).toBe(GENERIC_MESSAGE);
    return this;
  }

  thenTheResponseDoesNotReveal(text: string): this {
    expect(JSON.stringify(this.bodies[0])).not.toContain(text);
    return this;
  }

  thenTheResponseKeepsTheseDetails(details: readonly ErrorDetail[]): this {
    expect(this.bodies[0]?.details).toEqual(details);
    return this;
  }

  thenTheResponseOnlySendsTheseDetailFields(
    details: readonly ErrorDetail[],
  ): this {
    expect(this.bodies[0]?.details).toStrictEqual(details);
    return this;
  }

  thenTheResponseHasNoDetails(): this {
    expect(this.bodies[0]).toBeDefined();
    expect(this.bodies[0]).not.toHaveProperty('details');
    return this;
  }

  thenEachResponseCarriesTheRequestId(): this {
    expect(this.bodies.map((body) => body.requestId)).toEqual(
      this.conditions.map(() => REQUEST_ID),
    );
    return this;
  }
}
