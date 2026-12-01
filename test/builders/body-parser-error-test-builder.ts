import { HttpException } from '@nestjs/common';

import { translateBodyParserErrors } from '../../src/frameworks/http/body-parser-errors';

/** The `type` the body parser (`body-parser` / `raw-body`) gives each error. */
const MALFORMED_JSON = 'entity.parse.failed';
const TOO_LARGE = 'entity.too.large';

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
      { type: MALFORMED_JSON, status: 400 },
    );
  }

  static tooLarge(): Error {
    return Object.assign(new Error('request entity too large'), {
      type: TOO_LARGE,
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
    translateBodyParserErrors(error, {} as never, {} as never, (next) => {
      this.passedOn = next;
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
