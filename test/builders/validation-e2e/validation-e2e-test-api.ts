import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { IsInt, IsString, Length, Min } from 'class-validator';
import request from 'supertest';

import { createTestApp } from '../../create-test-app';
import {
  ValidationPayloadMother,
  type ValidationPayload,
} from './validation-payload-mother';

/** Test-only body, shaped like a real DTO; never part of the real API. */
class FixtureBody {
  @IsString()
  @Length(3, 20)
  username!: string;

  @IsInt()
  @Min(0)
  score!: number;
}

/** Test-only route that echoes a valid body; never part of the real API. */
@Controller('test-validation')
class ValidationFixtureController {
  @Post()
  @HttpCode(200)
  echo(@Body() body: FixtureBody): FixtureBody {
    return body;
  }
}

type PayloadKind = 'valid' | 'shortUsername' | 'unknownField' | 'malformedJson';

/** Testing API for the global NestJS ValidationPipe E2E suite. */
export class ValidationE2eTestAPI {
  private payloadKind: PayloadKind = 'valid';
  private app: NestExpressApplication | undefined;
  private response: request.Response | undefined;
  private sentPayload: ValidationPayload | undefined;

  givenAValidPayload(): this {
    this.payloadKind = 'valid';
    return this;
  }

  givenAPayloadWithShortUsername(): this {
    this.payloadKind = 'shortUsername';
    return this;
  }

  givenAPayloadWithAnUnknownField(): this {
    this.payloadKind = 'unknownField';
    return this;
  }

  givenMalformedJson(): this {
    this.payloadKind = 'malformedJson';
    return this;
  }

  async whenPostedToTheValidationEndpoint(): Promise<this> {
    this.app = await createTestApp({
      controllers: [ValidationFixtureController],
    });
    if (this.payloadKind === 'malformedJson') {
      this.response = await request(this.app.getHttpServer())
        .post('/api/v1/test-validation')
        .set('Content-Type', 'application/json')
        .send('{"username": ');
      return this;
    }

    this.sentPayload =
      this.payloadKind === 'shortUsername'
        ? ValidationPayloadMother.aPayloadWithShortUsername()
        : this.payloadKind === 'unknownField'
          ? ValidationPayloadMother.aPayloadWithUnknownField()
          : ValidationPayloadMother.aValidPayload();
    this.response = await request(this.app.getHttpServer())
      .post('/api/v1/test-validation')
      .send(this.sentPayload);
    return this;
  }

  thenItReturnsBadRequestWithUsernameLengthDetail(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: expect.stringContaining('username') as string,
      details: [{ field: 'username', issue: 'length' }],
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  thenItReturnsBadRequestForUnknownField(field: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      details: [{ field, issue: 'notAllowed' }],
    });
    return this;
  }

  thenItReturnsBadRequestForMalformedJson(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  thenTheHandlerEchoesTheValidBody(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(response.body).toEqual(this.sentPayload);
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
      throw new Error(
        'Call whenPostedToTheValidationEndpoint() before asserting',
      );
    }
    return this.response;
  }
}
