import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from '../../create-test-app';
import { AccessLogSpy } from './access-log-spy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Test-only routes that fail on purpose; never part of the real API. */
@Controller('test-errors')
class ErrorFixtureController {
  @Get('unexpected')
  failUnexpectedly(): never {
    throw new Error('SELECT password_hash FROM users WHERE id = 1 failed');
  }
}

/** One access log line: request id, method, path, status and duration. */
function accessLine(requestId: string, methodAndPath: string, status: number) {
  return new RegExp(`^\\[${requestId}\\] ${methodAndPath} ${status} \\d+ms$`);
}

/** Testing API for the error responses and access-log E2E suite. */
export class ErrorsE2eTestAPI {
  private clientRequestId: string | undefined;
  private rawBody: string | undefined;
  private contentType: string | undefined;
  private app: NestExpressApplication | undefined;
  private accessLog: AccessLogSpy | undefined;
  private response: request.Response | undefined;
  private requestId = '';
  private loggedLines: string[] = [];
  private loggedErrors: { message: string; stack: string }[] = [];

  givenAClientRequestId(requestId: string): this {
    this.clientRequestId = requestId;
    return this;
  }

  givenMalformedLoginJson(): this {
    this.contentType = 'application/json';
    this.rawBody = '{"username":"kenneth","password":"leaked-input",';
    return this;
  }

  givenALatin1LoginBody(): this {
    this.contentType = 'application/json; charset=latin1';
    this.rawBody = '{"username":"kenneth","password":"secret-password"}';
    return this;
  }

  /** One level past the urlencoded parser's default depth (32). */
  givenADeeplyNestedFormBody(): this {
    this.contentType = 'application/x-www-form-urlencoded';
    this.rawBody = `a${'[b]'.repeat(33)}=1`;
    return this;
  }

  /** Over BODY_SIZE_LIMIT (100 kB). */
  givenAnOversizedLoginBody(): this {
    this.contentType = 'application/json';
    this.rawBody = JSON.stringify({ username: 'x'.repeat(200_000) });
    return this;
  }

  async whenAnUnexpectedErrorRouteIsRequested(): Promise<this> {
    await this.sendGet('/api/v1/test-errors/unexpected');
    return this;
  }

  async whenAMissingRouteIsRequested(
    path = '/api/v1/no-such-route',
  ): Promise<this> {
    await this.sendGet(path);
    return this;
  }

  async whenHealthIsRequested(): Promise<this> {
    await this.sendGet('/api/v1/health');
    return this;
  }

  async whenProtectedProgressIsRequestedWithoutToken(): Promise<this> {
    await this.sendGet('/api/v1/progress');
    return this;
  }

  async whenTheRawBodyIsPostedToLogin(): Promise<this> {
    const app = await this.startApp();
    const req = request(app.getHttpServer()).post('/api/v1/auth/login');
    if (this.contentType !== undefined) {
      req.set('Content-Type', this.contentType);
    }
    if (this.clientRequestId !== undefined) {
      req.set('X-Request-Id', this.clientRequestId);
    }
    this.response = await req.send(this.rawBody ?? '');
    await this.captureLogs();
    return this;
  }

  thenItReturnsGenericInternalErrorWithoutLeakingDetails(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Unexpected error',
      requestId: response.headers['x-request-id'],
    });
    expect(response.text).not.toMatch(/password_hash|SELECT|at \w+ \(/);
    return this;
  }

  thenTheInternalErrorDetailAndStackWereLogged(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(500);
    expect(this.loggedErrors).toHaveLength(1);
    expect(this.loggedErrors[0]?.message).toContain(
      'SELECT password_hash FROM users WHERE id = 1 failed',
    );
    expect(this.loggedErrors[0]?.stack).toMatch(/at \w+/);
    return this;
  }

  thenNoErrorLineWasLoggedForThe404(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(404);
    // The access line comes last, so once it is there no error line follows.
    expect(this.loggedLines).toHaveLength(1);
    expect(this.loggedErrors).toEqual([]);
    return this;
  }

  thenTheServerIssuedItsOwnRequestIdInsteadOf(clientId: string): this {
    const response = this.requireResponse();
    expect(response.headers['x-request-id']).toMatch(UUID);
    expect(response.headers['x-request-id']).not.toBe(clientId);
    expect(response.body).toMatchObject({
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  thenItReturnsContractNotFound(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  thenRequestIdIsSentAndPoweredByIsHidden(): this {
    const response = this.requireResponse();
    expect(response.headers['x-request-id']).toMatch(UUID);
    expect(response.headers['x-powered-by']).toBeUndefined();
    return this;
  }

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenTheAccessLogRecorded(methodAndPath: string, status: number): this {
    expect(this.loggedLines).toEqual([
      expect.stringMatching(accessLine(this.requestId, methodAndPath, status)),
    ]);
    return this;
  }

  thenItReturnsFixedMalformedJsonErrorWithoutLeakingInput(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Malformed JSON body',
      requestId: this.requestId,
    });
    expect(response.text).not.toMatch(/leaked-input|JSON at position/);
    return this;
  }

  thenItReturnsUnsupportedCharsetError(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(415);
    expect(response.body).toEqual({
      statusCode: 415,
      error: 'Unsupported Media Type',
      message: 'Unsupported charset',
      requestId: this.requestId,
    });
    return this;
  }

  thenItReturnsDeeplyNestedFormError(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Form body too deeply nested',
      requestId: this.requestId,
    });
    return this;
  }

  thenItReturnsPayloadTooLargeError(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      statusCode: 413,
      error: 'Payload Too Large',
      message: 'Payload too large',
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  async close(): Promise<void> {
    if (this.accessLog) {
      this.accessLog.restore();
      this.accessLog = undefined;
    }
    if (this.app) {
      await this.app.close();
      this.app = undefined;
    }
  }

  private async startApp(): Promise<NestExpressApplication> {
    this.app = await createTestApp({ controllers: [ErrorFixtureController] });
    this.accessLog = new AccessLogSpy();
    return this.app;
  }

  private async sendGet(path: string): Promise<void> {
    const app = await this.startApp();
    const req = request(app.getHttpServer()).get(path);
    if (this.clientRequestId !== undefined) {
      req.set('X-Request-Id', this.clientRequestId);
    }
    this.response = await req;
    await this.captureLogs();
  }

  private async captureLogs(): Promise<void> {
    const response = this.requireResponse();
    this.requestId = String(response.headers['x-request-id']);
    if (!this.accessLog) {
      return;
    }
    this.loggedLines = await this.accessLog.linesOf(this.requestId);
    this.loggedErrors = this.accessLog.errorsOf(this.requestId);
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
