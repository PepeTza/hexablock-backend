import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import type { NodeEnv } from '../../../src/frameworks/config/environment';
import { createTestApp } from '../../create-test-app';

/** The parts of the OpenAPI document the Swagger E2E suite inspects. */
interface OpenApiDocument {
  paths: Record<
    string,
    | {
        get?: { responses?: Record<string, unknown> };
        post?: { responses?: Record<string, unknown> };
      }
    | undefined
  >;
  components: {
    schemas: Record<
      string,
      { properties?: Record<string, unknown>; required?: string[] } | undefined
    >;
  };
}

/** Testing API for the Swagger UI and OpenAPI document E2E suite. */
export class SwaggerE2eTestAPI {
  private nodeEnv: NodeEnv | undefined;
  private app: NestExpressApplication | undefined;
  private uiResponse: request.Response | undefined;
  private jsonResponse: request.Response | undefined;

  givenTheProductionEnvironment(): this {
    this.nodeEnv = 'production';
    return this;
  }

  async whenSwaggerUiIsRequested(): Promise<this> {
    const app = await this.startApp();
    this.uiResponse = await request(app.getHttpServer()).get('/api/docs');
    return this;
  }

  async whenTheOpenApiDocumentIsRequested(): Promise<this> {
    const app = await this.startApp();
    this.jsonResponse = await request(app.getHttpServer()).get(
      '/api/docs-json',
    );
    return this;
  }

  async whenSwaggerEndpointsAreRequested(): Promise<this> {
    const app = await this.startApp();
    this.uiResponse = await request(app.getHttpServer()).get('/api/docs');
    this.jsonResponse = await request(app.getHttpServer()).get(
      '/api/docs-json',
    );
    return this;
  }

  thenSwaggerUiIsServed(): this {
    const response = this.requireUiResponse();
    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
    return this;
  }

  thenTheOpenApiDocumentListsPath(path: string): this {
    const response = this.requireJsonResponse();
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty(['paths', path]);
    return this;
  }

  thenTheHealthResponsesAreDocumented(): this {
    const document = this.requireJsonResponse().body as OpenApiDocument;
    const responses = document.paths['/api/v1/health']?.get?.responses ?? {};
    expect(Object.keys(responses).sort()).toEqual(['200', '500', '503']);
    expect(document.components.schemas.HealthResponse?.properties).toEqual({
      status: expect.objectContaining({ enum: ['ok', 'error'] }) as unknown,
      database: expect.objectContaining({ enum: ['ok', 'down'] }) as unknown,
    });
    expect(
      document.components.schemas.ErrorResponseDto?.required?.sort(),
    ).toEqual(['error', 'message', 'requestId', 'statusCode']);
    return this;
  }

  thenTheLoginResponsesAreDocumented(): this {
    // api-contracts §3 lists 400, 401 and 429 for login.
    const document = this.requireJsonResponse().body as OpenApiDocument;
    const responses =
      document.paths['/api/v1/auth/login']?.post?.responses ?? {};
    expect(Object.keys(responses).sort()).toEqual(['200', '400', '401', '429']);
    return this;
  }

  thenBothSwaggerEndpointsReturnNotFound(): this {
    expect(this.requireUiResponse().status).toBe(404);
    expect(this.requireJsonResponse().status).toBe(404);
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
      this.nodeEnv !== undefined ? { nodeEnv: this.nodeEnv } : {},
    );
    return this.app;
  }

  private requireUiResponse(): request.Response {
    if (!this.uiResponse) {
      throw new Error('Call whenSwaggerUiIsRequested() before asserting');
    }
    return this.uiResponse;
  }

  private requireJsonResponse(): request.Response {
    if (!this.jsonResponse) {
      throw new Error(
        'Call whenTheOpenApiDocumentIsRequested() before asserting',
      );
    }
    return this.jsonResponse;
  }
}
