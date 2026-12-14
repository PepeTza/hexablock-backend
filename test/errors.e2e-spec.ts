import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { AccessLogSpy } from './builders/access-log-test-builder';
import { createTestApp } from './create-test-app';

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

describe('Error responses (e2e)', () => {
  let app: NestExpressApplication;
  let accessLog: AccessLogSpy;

  beforeEach(async () => {
    app = await createTestApp({ controllers: [ErrorFixtureController] });
    accessLog = new AccessLogSpy();
  });

  afterEach(async () => {
    accessLog.restore();
    await app.close();
  });

  it('should_return_generic_500_with_request_id_when_an_unexpected_error_happens', async () => {
    // Act
    const response = await request(app.getHttpServer()).get(
      '/api/v1/test-errors/unexpected',
    );

    // Assert
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Unexpected error',
      requestId: response.headers['x-request-id'],
    });
    expect(response.text).not.toMatch(/password_hash|SELECT|at \w+ \(/);
  });

  it('should_log_the_detail_and_stack_under_the_request_id_when_a_500_happens', async () => {
    // Act (#123): api-contracts §1, the detail goes only to the log.
    const response = await request(app.getHttpServer()).get(
      '/api/v1/test-errors/unexpected',
    );

    // Assert
    const requestId = String(response.headers['x-request-id']);
    const errors = accessLog.errorsOf(requestId);
    expect(response.status).toBe(500);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toContain(
      'SELECT password_hash FROM users WHERE id = 1 failed',
    );
    expect(errors[0]?.stack).toMatch(/at \w+/);
  });

  it('should_write_no_error_line_when_the_answer_is_a_4xx', async () => {
    // Act (#123): only its access line.
    const response = await request(app.getHttpServer()).get(
      '/api/v1/no-such-route',
    );

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(response.status).toBe(404);
    // The access line comes last, so once it is there no error line follows.
    expect(await accessLog.linesOf(requestId)).toHaveLength(1);
    expect(accessLog.errorsOf(requestId)).toEqual([]);
  });

  it('should_ignore_the_request_id_when_the_client_sends_one', async () => {
    // Act (#123): api-contracts §1, the server always makes its own id.
    const response = await request(app.getHttpServer())
      .get('/api/v1/no-such-route')
      .set('X-Request-Id', 'chosen-by-the-client');

    // Assert
    expect(response.headers['x-request-id']).toMatch(UUID);
    expect(response.headers['x-request-id']).not.toBe('chosen-by-the-client');
    expect(response.body).toMatchObject({
      requestId: response.headers['x-request-id'],
    });
  });

  it('should_return_404_in_the_contract_format_when_the_route_does_not_exist', async () => {
    // Act
    const response = await request(app.getHttpServer()).get(
      '/api/v1/no-such-route',
    );

    // Assert
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      requestId: response.headers['x-request-id'],
    });
  });

  it('should_send_x_request_id_and_hide_x_powered_by', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/api/v1/health');

    // Assert
    expect(response.headers['x-request-id']).toMatch(UUID);
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('should_log_the_401_with_its_request_id_when_the_token_is_missing', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/api/v1/progress');

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(response.status).toBe(401);
    expect(await accessLog.linesOf(requestId)).toEqual([
      expect.stringMatching(accessLine(requestId, 'GET /api/v1/progress', 401)),
    ]);
  });

  it('should_log_the_404_with_its_request_id_when_the_route_does_not_exist', async () => {
    // Act
    const response = await request(app.getHttpServer()).get(
      '/api/v1/no-such-route?token=secret',
    );

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(await accessLog.linesOf(requestId)).toEqual([
      expect.stringMatching(
        accessLine(requestId, 'GET /api/v1/no-such-route', 404),
      ),
    ]);
  });

  it('should_return_the_fixed_400_and_log_it_when_the_json_is_malformed', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username":"kenneth","password":"leaked-input",');

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Malformed JSON body',
      requestId,
    });
    expect(response.text).not.toMatch(/leaked-input|JSON at position/);
    expect(await accessLog.linesOf(requestId)).toEqual([
      expect.stringMatching(
        accessLine(requestId, 'POST /api/v1/auth/login', 400),
      ),
    ]);
  });

  it('should_return_415_and_log_it_when_the_charset_is_not_supported', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json; charset=latin1')
      .send('{"username":"kenneth","password":"secret-password"}');

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(response.status).toBe(415);
    expect(response.body).toEqual({
      statusCode: 415,
      error: 'Unsupported Media Type',
      message: 'Unsupported charset',
      requestId,
    });
    expect(await accessLog.linesOf(requestId)).toEqual([
      expect.stringMatching(
        accessLine(requestId, 'POST /api/v1/auth/login', 415),
      ),
    ]);
  });

  it('should_return_400_and_log_it_when_the_form_is_too_deeply_nested', async () => {
    // Arrange: one level past the urlencoded parser's default depth (32).
    const form = `a${'[b]'.repeat(33)}=1`;

    // Act
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send(form);

    // Assert
    const requestId = String(response.headers['x-request-id']);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Form body too deeply nested',
      requestId,
    });
    expect(await accessLog.linesOf(requestId)).toEqual([
      expect.stringMatching(
        accessLine(requestId, 'POST /api/v1/auth/login', 400),
      ),
    ]);
  });

  it('should_return_413_when_the_body_is_too_large', async () => {
    // Arrange: over BODY_SIZE_LIMIT (100 kB).
    const body = JSON.stringify({ username: 'x'.repeat(200_000) });

    // Act
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send(body);

    // Assert
    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      statusCode: 413,
      error: 'Payload Too Large',
      message: 'Payload too large',
      requestId: response.headers['x-request-id'],
    });
  });
});
