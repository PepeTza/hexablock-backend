import { EventEmitter } from 'node:events';

import type {
  ArgumentsHost,
  CallHandler,
  ExecutionContext,
  LoggerService,
} from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';

import { AllExceptionsFilter } from '../../src/frameworks/http/all-exceptions.filter';
import {
  requestIdMiddleware,
  type RequestWithId,
} from '../../src/frameworks/http/request-id';
import { RequestLoggingInterceptor } from '../../src/frameworks/http/request-logging.interceptor';

export const REQUEST_ID = '6f1c2a9e-0000-4000-8000-000000000001';

/** Values that must never reach the log (decision 22). */
const SECRETS = /super-secret|secret-token|remember/;

/**
 * Fake Express response: `json()` sends the body, so Node closes the
 * response as the real one does. A client that goes away closes it with
 * nothing sent.
 */
class FakeResponse extends EventEmitter {
  statusCode = 200;
  writableFinished = false;

  status(code: number): this {
    this.statusCode = code;
    return this;
  }

  json(): this {
    this.writableFinished = true;
    this.emit('close');
    return this;
  }

  setHeader(): this {
    return this;
  }
}

/**
 * Testing API (Builder) for the access log aspect: the interceptor and the
 * exception filter schedule one line per request, written when the response
 * is over with the status actually sent. It fakes the logger, the clock and
 * the Express request and response, so a test reads as "a request arrived at
 * 100 ms, the handler answered 201 at 142 ms, one line was logged".
 */
export class AccessLogTestBuilder {
  private readonly log = jest.fn();
  private readonly logger: LoggerService = {
    log: this.log,
    error: jest.fn(),
    warn: jest.fn(),
  };
  private now = 0;
  private readonly request: {
    method: string;
    originalUrl: string;
    requestId: string;
    startedAt?: number;
    headers: object;
    body: object;
  } = {
    method: 'POST',
    originalUrl: '/api/v1/auth/login?remember=true',
    requestId: REQUEST_ID,
    startedAt: 0,
    headers: { authorization: 'Bearer secret-token' },
    body: { username: 'kenneth', password: 'super-secret' },
  };
  private readonly response = new FakeResponse();

  // --- GIVEN ---

  givenARequest(method: string, originalUrl: string): this {
    this.request.method = method;
    this.request.originalUrl = originalUrl;
    return this;
  }

  /** When `requestIdMiddleware` saw the request, in ms. */
  givenItArrivedAt(ms: number): this {
    this.request.startedAt = ms;
    return this;
  }

  /** `requestIdMiddleware` never saw the request. */
  givenNoArrivalTime(): this {
    delete this.request.startedAt;
    return this;
  }

  /** Writing a log line throws, e.g. stdout is gone. */
  givenALoggerThatFails(): this {
    this.log.mockImplementation(() => {
      throw new Error('write EPIPE');
    });
    return this;
  }

  /** What the clock reads when the line is written, in ms. */
  givenTheClockReads(ms: number): this {
    this.now = ms;
    return this;
  }

  // --- WHEN ---

  /** `requestIdMiddleware` sees the request while the clock reads `ms`. */
  whenTheRequestArrivesAt(ms: number): void {
    const clock = jest.spyOn(Date, 'now').mockReturnValue(ms);
    try {
      requestIdMiddleware(
        this.request as unknown as RequestWithId,
        this.response as never,
        () => undefined,
      );
    } finally {
      clock.mockRestore();
    }
  }

  /** The handler answers `statusCode` and Nest sends it. */
  async whenTheHandlerAnswers(statusCode: number): Promise<void> {
    await this.intercept(of({ ok: true }));
    this.response.statusCode = statusCode;
    this.response.json();
  }

  /** The client disconnects while the handler is still working. */
  async whenTheClientDisconnectsBeforeTheAnswer(): Promise<void> {
    await this.intercept(of({ ok: true }));
    this.response.emit('close');
  }

  /** The handler answers, but sending its result fails, as Nest reports. */
  async whenTheHandlerAnswersButSendingFails(): Promise<void> {
    await this.intercept(of({ score: 1n }));
    this.whenTheFilterCatches(
      new TypeError('Do not know how to serialize a BigInt'),
    );
  }

  /** The handler throws `error` and the exception filter answers it. */
  async whenTheHandlerFailsWith(error: Error): Promise<void> {
    await this.intercept(throwError(() => error)).catch((passedOn: unknown) => {
      this.whenTheFilterCatches(passedOn);
    });
  }

  /** The filter answers `error` (from a guard, a parser or the router). */
  whenTheFilterCatches(error: unknown): void {
    new AllExceptionsFilter(this.logger, () => this.now).catch(
      error,
      this.http() as unknown as ArgumentsHost,
    );
  }

  // --- THEN ---

  thenItLogsOnly(line: string): void {
    expect(this.log.mock.calls).toEqual([[line]]);
  }

  thenItTriedToLogOnce(): void {
    expect(this.log).toHaveBeenCalledTimes(1);
  }

  thenTheLogHidesTheBodyHeadersAndQuery(): void {
    expect(this.log).toHaveBeenCalled();
    expect(JSON.stringify(this.log.mock.calls)).not.toMatch(SECRETS);
  }

  thenTheRequestArrivedAt(ms: number): void {
    expect(this.request.startedAt).toBe(ms);
  }

  // --- Fakes ---

  private intercept(answer: ReturnType<CallHandler['handle']>) {
    const handler: CallHandler = { handle: () => answer };
    return lastValueFrom(
      new RequestLoggingInterceptor(this.logger, () => this.now).intercept(
        this.http() as unknown as ExecutionContext,
        handler,
      ),
    );
  }

  private http() {
    return {
      switchToHttp: () => ({
        getRequest: () => this.request,
        getResponse: () => this.response,
      }),
    };
  }
}

/**
 * Collects the lines the `HTTP` logger writes during an e2e test, so a test
 * can find the access log line of its own request id.
 */
export class AccessLogSpy {
  private readonly spy = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);

  private readonly errorSpy = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  /** The error lines logged for `requestId`, each with its stack. */
  errorsOf(requestId: string): { message: string; stack: string }[] {
    return this.errorSpy.mock.calls
      .map(([message, stack]) => ({
        message: String(message),
        stack: String(stack),
      }))
      .filter(({ message }) => message.startsWith(`[${requestId}]`));
  }

  /**
   * The lines logged for `requestId`. The line is written when the server
   * closes the response, which may come after the client has the answer, so
   * it waits for a line for up to about 50 ms.
   */
  async linesOf(requestId: string): Promise<string[]> {
    for (let wait = 0; wait < 50; wait++) {
      const lines = this.loggedFor(requestId);
      if (lines.length > 0) {
        return lines;
      }
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    return this.loggedFor(requestId);
  }

  private loggedFor(requestId: string): string[] {
    return this.spy.mock.calls
      .map(([message]) => String(message))
      .filter((line) => line.startsWith(`[${requestId}]`));
  }

  restore(): void {
    this.spy.mockRestore();
    this.errorSpy.mockRestore();
  }
}
