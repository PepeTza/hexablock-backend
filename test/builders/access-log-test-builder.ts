import type {
  ArgumentsHost,
  CallHandler,
  ExecutionContext,
  LoggerService,
} from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';

import { AllExceptionsFilter } from '../../src/frameworks/http/all-exceptions.filter';
import { RequestLoggingInterceptor } from '../../src/frameworks/http/request-logging.interceptor';

export const REQUEST_ID = '6f1c2a9e-0000-4000-8000-000000000001';

/** Values that must never reach the log (decision 22). */
const SECRETS = /super-secret|secret-token|remember/;

interface FakeResponse {
  statusCode: number;
  status(code: number): FakeResponse;
  json(body: unknown): FakeResponse;
}

/**
 * Testing API (Builder) for the access log aspect: the interceptor logs the
 * requests a handler answers and the exception filter logs every rejection.
 * It fakes the logger, the clock and the Express request and response, so a
 * test reads as "a request arrived at 100 ms, the handler answered 201 at
 * 142 ms, one line was logged".
 */
export class AccessLogTestBuilder {
  private readonly log = jest.fn();
  private readonly logger: LoggerService = {
    log: this.log,
    error: jest.fn(),
    warn: jest.fn(),
  };
  private now = 0;
  private readonly request = {
    method: 'POST',
    originalUrl: '/api/v1/auth/login?remember=true',
    requestId: REQUEST_ID,
    startedAt: 0,
    headers: { authorization: 'Bearer secret-token' },
    body: { username: 'kenneth', password: 'super-secret' },
  };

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

  /** What the clock reads when the line is written, in ms. */
  givenTheClockReads(ms: number): this {
    this.now = ms;
    return this;
  }

  // --- WHEN ---

  async whenTheHandlerAnswers(statusCode: number): Promise<void> {
    await lastValueFrom(
      this.interceptor().intercept(
        this.context(statusCode),
        this.handler(of({ ok: true })),
      ),
    );
  }

  /** Resolves with the error the interceptor passed on. */
  async whenTheHandlerFailsWith(error: Error): Promise<unknown> {
    return lastValueFrom(
      this.interceptor().intercept(
        this.context(200),
        this.handler(throwError(() => error)),
      ),
    ).catch((passedOn: unknown) => passedOn);
  }

  /** A guard, a parser or the router rejected the request with `error`. */
  whenTheFilterCatches(error: unknown): void {
    new AllExceptionsFilter(this.logger, () => this.now).catch(
      error,
      this.host(),
    );
  }

  // --- THEN ---

  thenItLogsOnly(line: string): void {
    expect(this.log.mock.calls).toEqual([[line]]);
  }

  thenItLogsNothing(): void {
    expect(this.log).not.toHaveBeenCalled();
  }

  thenTheLogHidesTheBodyHeadersAndQuery(): void {
    expect(this.log).toHaveBeenCalled();
    expect(JSON.stringify(this.log.mock.calls)).not.toMatch(SECRETS);
  }

  // --- Fakes ---

  private interceptor(): RequestLoggingInterceptor {
    return new RequestLoggingInterceptor(this.logger, () => this.now);
  }

  private handler(answer: ReturnType<CallHandler['handle']>): CallHandler {
    return { handle: () => answer };
  }

  private context(statusCode: number): ExecutionContext {
    return this.http({ statusCode }) as unknown as ExecutionContext;
  }

  private host(): ArgumentsHost {
    const response: FakeResponse = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    };
    return this.http(response) as unknown as ArgumentsHost;
  }

  private http(response: object) {
    return {
      switchToHttp: () => ({
        getRequest: () => this.request,
        getResponse: () => response,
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

  /** The lines logged for `requestId`. */
  linesOf(requestId: string): string[] {
    return this.spy.mock.calls
      .map(([message]) => String(message))
      .filter((line) => line.startsWith(`[${requestId}]`));
  }

  restore(): void {
    this.spy.mockRestore();
  }
}
