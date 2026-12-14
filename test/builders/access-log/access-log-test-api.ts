import { EventEmitter } from 'node:events';

import {
  type ArgumentsHost,
  type CallHandler,
  ConflictException,
  type ExecutionContext,
  type LoggerService,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { lastValueFrom, of, throwError } from 'rxjs';

import { AllExceptionsFilter } from '../../../src/frameworks/http/all-exceptions.filter';
import {
  requestIdMiddleware,
  type RequestWithId,
} from '../../../src/frameworks/http/request-id';
import { RequestLoggingInterceptor } from '../../../src/frameworks/http/request-logging.interceptor';
import {
  ACCESS_LOG_REQUEST_ID,
  AccessLogRequestMother,
  type AccessLogRequest,
  PRIVATE_REQUEST_MARKERS,
} from './access-log-request-mother';

type RequestFailure = 'guard rejection' | 'missing route' | 'username conflict';

/** Closing after JSON is sent is distinct from a client disconnect. */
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

class AccessLogSink implements LoggerService {
  readonly writes: unknown[][] = [];
  failedWrites = 0;

  constructor(private readonly fails: boolean) {}

  log(...args: unknown[]): void {
    if (this.fails) {
      this.failedWrites += 1;
      throw new Error('write EPIPE');
    }
    this.writes.push(args);
  }

  error(): void {}
  warn(): void {}
}

interface RequestScenario {
  request: AccessLogRequest;
  response: FakeResponse;
  logger: AccessLogSink;
}

/** Testing API for request timing and the line written when a response closes. */
export class AccessLogTestAPI {
  private method: string | undefined;
  private url: string | undefined;
  private arrivalTime: number | undefined = 0;
  private now = 0;
  private loggerFails = false;
  private responseStatus = 200;
  private failure: RequestFailure = 'guard rejection';
  private scenario: RequestScenario | undefined;

  givenARequest(method: string, url: string): this {
    this.method = method;
    this.url = url;
    return this;
  }

  givenItArrivedAt(ms: number): this {
    this.arrivalTime = ms;
    return this;
  }

  givenNoArrivalTime(): this {
    this.arrivalTime = undefined;
    return this;
  }

  givenALoggerThatFails(): this {
    this.loggerFails = true;
    return this;
  }

  givenTheClockReads(ms: number): this {
    this.now = ms;
    return this;
  }

  givenTheHandlerAnswersWith(status: number): this {
    this.responseStatus = status;
    return this;
  }

  givenAFailure(failure: RequestFailure): this {
    this.failure = failure;
    return this;
  }

  whenTheRequestArrives(): this {
    const { request, response } = this.prepareScenario();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(this.now);
    try {
      requestIdMiddleware(
        request as RequestWithId,
        response as unknown as Response,
        () => undefined,
      );
    } finally {
      clock.mockRestore();
    }
    return this;
  }

  async whenTheHandlerAnswers(): Promise<this> {
    const scenario = this.prepareScenario();
    await this.intercept(scenario, of({ ok: true }));
    scenario.response.status(this.responseStatus).json();
    return this;
  }

  async whenTheClientDisconnectsBeforeTheAnswer(): Promise<this> {
    const scenario = this.prepareScenario();
    await this.intercept(scenario, of({ ok: true }));
    scenario.response.emit('close');
    return this;
  }

  async whenTheHandlerAnswersButSendingFails(): Promise<this> {
    const scenario = this.prepareScenario();
    await this.intercept(scenario, of({ score: 1n }));
    this.filter(
      scenario,
      new TypeError('Do not know how to serialize a BigInt'),
    );
    return this;
  }

  async whenTheHandlerFails(): Promise<this> {
    const scenario = this.prepareScenario();
    const error = this.requestFailure();
    await this.intercept(
      scenario,
      throwError(() => error),
    ).catch((passedOn: unknown) => this.filter(scenario, passedOn));
    return this;
  }

  whenTheFilterCatchesTheFailure(): this {
    this.filter(this.prepareScenario(), this.requestFailure());
    return this;
  }

  thenItLogsOnly(lineWithoutId: string): this {
    expect(this.observed().logger.writes).toEqual([
      [`[${ACCESS_LOG_REQUEST_ID}] ${lineWithoutId}`],
    ]);
    return this;
  }

  thenTheResponseFinishesDespiteOneFailedLogWrite(status: number): this {
    const { logger, response } = this.observed();
    expect(response.writableFinished).toBe(true);
    expect(response.statusCode).toBe(status);
    expect(logger.failedWrites).toBe(1);
    expect(logger.writes).toEqual([]);
    return this;
  }

  thenTheLogHidesTheBodyHeadersAndQuery(): this {
    const { writes } = this.observed().logger;
    expect(writes.length).toBeGreaterThan(0);
    expect(JSON.stringify(writes)).not.toMatch(PRIVATE_REQUEST_MARKERS);
    return this;
  }

  thenTheRequestArrivedAt(ms: number): this {
    expect(this.observed().request.startedAt).toBe(ms);
    return this;
  }

  private prepareScenario(): RequestScenario {
    const scenario = {
      request: AccessLogRequestMother.aRequest({
        method: this.method,
        originalUrl: this.url,
        startedAt: this.arrivalTime,
      }),
      response: new FakeResponse(),
      logger: new AccessLogSink(this.loggerFails),
    };
    this.scenario = scenario;
    return scenario;
  }

  private observed(): RequestScenario {
    if (!this.scenario) throw new Error('Run the request before checking it');
    return this.scenario;
  }

  private requestFailure(): Error {
    switch (this.failure) {
      case 'guard rejection':
        return new UnauthorizedException();
      case 'missing route':
        return new NotFoundException(`Cannot GET ${this.url}`);
      case 'username conflict':
        return new ConflictException('Username already taken');
    }
  }

  private intercept(
    scenario: RequestScenario,
    answer: ReturnType<CallHandler['handle']>,
  ) {
    const handler: CallHandler = { handle: () => answer };
    return lastValueFrom(
      new RequestLoggingInterceptor(scenario.logger, () => this.now).intercept(
        this.http(scenario) as unknown as ExecutionContext,
        handler,
      ),
    );
  }

  private filter(scenario: RequestScenario, error: unknown): void {
    new AllExceptionsFilter(scenario.logger, () => this.now).catch(
      error,
      this.http(scenario) as unknown as ArgumentsHost,
    );
  }

  private http({ request, response }: RequestScenario) {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    };
  }
}
