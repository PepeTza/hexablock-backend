import { HttpException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import {
  ApplicationError,
  type ApplicationErrorKind,
} from '../../../src/application/errors/application-error';

const DATABASE_FAILURES = {
  duplicate_username: {
    code: 'P2002',
    message:
      'Unique constraint failed on the fields: (`username`) of table `users`',
  },
  missing_level: {
    code: 'P2025',
    message:
      'An operation failed because it depends on one or more records that were required but not found. Record to update not found in table `levels`',
  },
  foreign_key: {
    code: 'P2003',
    message: 'Foreign key constraint failed on the field: `level_id`',
  },
};

export type DatabaseFailure = keyof typeof DATABASE_FAILURES;

export type ErrorCondition =
  | { kind: 'unexpected'; message: string }
  | { kind: 'application'; category: ApplicationErrorKind; message: string }
  | { kind: 'database'; failure: DatabaseFailure }
  | { kind: 'not-found'; message?: string }
  | { kind: 'http'; message: string; status: number }
  | { kind: 'http-with-details'; message: string; details: unknown };

/** Object Mother for failures the HTTP adapter translates into a response. */
export class ErrorResponseMother {
  static anError(
    condition: ErrorCondition = { kind: 'unexpected', message: 'boom' },
  ): Error {
    return this.build(condition);
  }

  private static build(condition: ErrorCondition): Error {
    switch (condition.kind) {
      case 'unexpected':
        return new Error(condition.message);
      case 'application':
        return new ApplicationError(condition.category, condition.message);
      case 'database': {
        const { code, message } = DATABASE_FAILURES[condition.failure];
        return new Prisma.PrismaClientKnownRequestError(message, {
          code,
          clientVersion: '7.10.1',
        });
      }
      case 'not-found':
        return new NotFoundException(condition.message);
      case 'http':
        if (
          !Number.isInteger(condition.status) ||
          condition.status < 400 ||
          condition.status > 599
        ) {
          throw new Error('An HTTP failure requires a 4xx or 5xx status');
        }
        return new HttpException(condition.message, condition.status);
      case 'http-with-details':
        // The response serializer is responsible for filtering malformed details.
        return new HttpException(
          { message: condition.message, details: condition.details },
          400,
        );
    }
  }
}
