import { HttpException } from '@nestjs/common';

import {
  MALFORMED_BODY_TYPE,
  TOO_LARGE_BODY_TYPE,
  translateBodyParserErrors,
} from '../../src/frameworks/http/body-parser-errors';

/**
 * Object Mother: errors as the Express body parser raises them, with the
 * raw `JSON.parse` text that must never reach a client.
 */
export class BodyParserErrorMother {
  static malformedJson(): Error {
    return Object.assign(
      new SyntaxError(
        `Unexpected token '}', "{"password":}" is not valid JSON`,
      ),
      { type: MALFORMED_BODY_TYPE, status: 400 },
    );
  }

  static unsupportedCharset(): Error {
    return BodyParserErrorMother.raised(
      415,
      'charset.unsupported',
      'unsupported charset "LATIN1"',
    );
  }

  static unsupportedEncoding(): Error {
    return BodyParserErrorMother.raised(
      415,
      'encoding.unsupported',
      'unsupported content encoding "compress"',
    );
  }

  static tooManyFields(): Error {
    return BodyParserErrorMother.raised(
      413,
      'parameters.too.many',
      'too many parameters',
    );
  }

  static abortedUpload(): Error {
    return BodyParserErrorMother.raised(
      400,
      'request.aborted',
      'request aborted',
    );
  }

  static sizeMismatch(): Error {
    return BodyParserErrorMother.raised(
      400,
      'request.size.invalid',
      'request size did not match content length',
    );
  }

  static tooDeeplyNested(): Error {
    return BodyParserErrorMother.raised(
      400,
      'querystring.parse.rangeError',
      'The input exceeded the depth',
    );
  }

  /** A server-side stream fault, which must stay a `500`. */
  static streamNotReadable(): Error {
    return BodyParserErrorMother.raised(
      500,
      'stream.not.readable',
      'stream is not readable',
    );
  }

  /** The other parser errors carry the parser's own text and status. */
  private static raised(status: number, type: string, message: string): Error {
    return Object.assign(new Error(message), { type, status });
  }

  static tooLarge(): Error {
    return Object.assign(new Error('request entity too large'), {
      type: TOO_LARGE_BODY_TYPE,
      status: 413,
    });
  }
}

/**
 * Testing API (Builder) for `translateBodyParserErrors`: hands it an error as
 * Express does and checks what it passes on to Nest.
 */
export class BodyParserErrorTestBuilder {
  private passedOn: unknown;

  whenTheBodyParserFailsWith(error: Error): this {
    translateBodyParserErrors(error, {} as never, {} as never, (forwarded) => {
      this.passedOn = forwarded;
    });
    return this;
  }

  thenItPassesOnAnHttpError(status: number, message: string): void {
    expect(this.passedOn).toBeInstanceOf(HttpException);
    const error = this.passedOn as HttpException;
    expect(error.getStatus()).toBe(status);
    expect(error.getResponse()).toMatchObject({ message });
  }

  thenItPassesOn(error: Error): void {
    expect(this.passedOn).toBe(error);
  }
}
