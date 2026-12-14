import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { createTestApp } from '../../create-test-app';

export const PANEL_ORIGIN = 'http://localhost:5173';
export const OTHER_ORIGIN = 'https://evil.example.com';

const HEALTH_PATH = '/api/v1/health';

/** Testing API for the CORS middleware E2E suite. */
export class CorsE2eTestAPI {
  private allowedOrigins: string[] | undefined;
  private app: NestExpressApplication | undefined;
  private response: request.Response | undefined;

  givenConfiguredOrigins(origins: readonly string[]): this {
    this.allowedOrigins = [...origins];
    return this;
  }

  givenNoConfiguredOrigins(): this {
    this.allowedOrigins = undefined;
    return this;
  }

  async whenAPreflightIsSentFrom(
    origin: string,
    requestedHeaders?: string,
  ): Promise<this> {
    const app = await this.startApp();
    const req = request(app.getHttpServer())
      .options(HEALTH_PATH)
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'PUT');
    if (requestedHeaders !== undefined) {
      req.set('Access-Control-Request-Headers', requestedHeaders);
    }
    this.response = await req;
    return this;
  }

  async whenHealthIsRequestedFrom(origin: string): Promise<this> {
    const app = await this.startApp();
    this.response = await request(app.getHttpServer())
      .get(HEALTH_PATH)
      .set('Origin', origin);
    return this;
  }

  async whenMalformedJsonIsPostedToLoginFrom(origin: string): Promise<this> {
    const app = await this.startApp();
    this.response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .set('Content-Type', 'application/json')
      .send('{"username":');
    return this;
  }

  thenThePreflightAllows(origin: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-methods']).toBe(
      'GET,POST,PUT',
    );
    expect(response.headers['access-control-allow-headers']).toBe(
      'Authorization,Content-Type',
    );
    expect(
      response.headers['access-control-allow-credentials'],
    ).toBeUndefined();
    return this;
  }

  thenTheResponseHasStatusAndAllowsOrigin(
    status: number,
    origin: string,
  ): this {
    const response = this.requireResponse();
    expect(response.status).toBe(status);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    return this;
  }

  thenNoAllowOriginHeaderIsSent(): this {
    const response = this.requireResponse();
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    return this;
  }

  thenNoPreflightHeadersAreSent(): this {
    const response = this.requireResponse();
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.headers['access-control-allow-methods']).toBeUndefined();
    return this;
  }

  thenARequestIdHeaderIsPresent(): this {
    const response = this.requireResponse();
    expect(response.headers['x-request-id']).toBeDefined();
    return this;
  }

  async close(): Promise<void> {
    if (this.app) {
      await this.app.close();
      this.app = undefined;
    }
  }

  private async startApp(): Promise<NestExpressApplication> {
    this.app = await createTestApp(
      this.allowedOrigins !== undefined
        ? { corsOrigins: this.allowedOrigins }
        : {},
    );
    return this.app;
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
