import { HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { translateBodyParserErrors } from '../../../src/frameworks/http/body-parser-errors';
import {
  BodyParserErrorMother,
  type FailureKind,
} from './body-parser-error-mother';

/** Testing API for what the middleware forwards along the Express pipeline. */
export class BodyParserErrorsTestAPI {
  private kind: FailureKind = 'malformed_json';
  private original: Error | undefined;
  private forwarded: unknown;
  private translationFailure: unknown;

  givenTheFailure(kind: FailureKind): this {
    this.kind = kind;
    return this;
  }

  whenTheFailureIsTranslated(): this {
    this.original = BodyParserErrorMother.aFailure(this.kind);
    try {
      // The middleware only uses the error and next, so the HTTP objects are empty.
      translateBodyParserErrors(
        this.original,
        {} as Request,
        {} as Response,
        (value: unknown) => {
          this.forwarded = value;
        },
      );
    } catch (error: unknown) {
      this.translationFailure = error;
    }
    return this;
  }

  thenTheContractErrorIsForwarded(status: number, message: string): this {
    expect(this.translationFailure).toBeUndefined();
    expect(this.forwarded).toBeInstanceOf(HttpException);
    if (this.forwarded instanceof HttpException) {
      expect(this.forwarded.getStatus()).toBe(status);
      expect(this.forwarded.getResponse()).toMatchObject({ message });
    }
    return this;
  }

  thenTheOriginalErrorIsForwarded(): this {
    expect(this.translationFailure).toBeUndefined();
    expect(this.original).toBeInstanceOf(Error);
    expect(this.forwarded).toBe(this.original);
    return this;
  }
}
