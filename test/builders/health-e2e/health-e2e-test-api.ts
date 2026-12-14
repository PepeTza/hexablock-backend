import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import type { IDatabaseProbe } from '../../../src/application/ports/database-probe';
import { DATABASE_PROBE } from '../../../src/frameworks/health/health.tokens';
import { createTestApp } from '../../create-test-app';

/** Testing API for the `GET /api/v1/health` E2E suite. */
export class HealthE2eTestAPI {
  private databaseReachable = true;
  private app: NestExpressApplication | undefined;
  private response: request.Response | undefined;

  givenAnUnreachableDatabase(): this {
    this.databaseReachable = false;
    return this;
  }

  async whenHealthIsRequested(): Promise<this> {
    const overrides = this.databaseReachable
      ? []
      : [
          {
            token: DATABASE_PROBE,
            value: {
              isReachable: () => Promise.resolve(false),
            } satisfies IDatabaseProbe,
          },
        ];
    this.app = await createTestApp({ overrides });
    this.response = await request(this.app.getHttpServer()).get(
      '/api/v1/health',
    );
    return this;
  }

  thenTheApiReportsHealthy(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'ok' });
    return this;
  }

  thenTheApiReportsDatabaseDown(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error', database: 'down' });
    return this;
  }

  async close(): Promise<void> {
    if (this.app) {
      await this.app.close();
      this.app = undefined;
    }
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call whenHealthIsRequested() before asserting');
    }
    return this.response;
  }
}
