import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import {
  LOGIN_IP_RATE_LIMIT,
  LOGIN_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from '../../../src/adapters/http/auth/auth-rate-limit';
import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import {
  AUTH_E2E_PASSWORD,
  AUTH_E2E_PREFIX,
  AuthCredentialsMother,
  type AuthCredentials,
} from './auth-credentials-mother';

type SetupAction = () => Promise<void>;

/** Testing API for the `/api/v1/auth/*` E2E suite. */
export class AuthE2eTestAPI {
  private trustProxyHops = 0;
  private readonly setups: SetupAction[] = [];
  private credentials: AuthCredentials | undefined;
  private registeredToken: string | undefined;
  private app: NestExpressApplication | undefined;
  private response: request.Response | undefined;
  private secondResponse: request.Response | undefined;

  givenTrustedProxies(hops: number): this {
    this.trustProxyHops = hops;
    return this;
  }

  givenARegisteredUser(): this {
    const account = AuthCredentialsMother.aValidAccount();
    this.credentials = account;
    this.setups.push(async () => {
      const res = await this.post('register', account).expect(201);
      this.registeredToken = (res.body as { accessToken: string }).accessToken;
    });
    return this;
  }

  givenARegisteredUserWithA72BytePassword(): this {
    const account = AuthCredentialsMother.a72BytePasswordAccount();
    this.credentials = account;
    this.setups.push(async () => {
      await this.post('register', account).expect(201);
    });
    return this;
  }

  givenFiveFailedLoginsForOneUsername(): this {
    const account = AuthCredentialsMother.aValidAccount({
      password: 'wrongPass1',
    });
    this.credentials = account;
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await this.post('login', account).expect(401);
      }
    });
    return this;
  }

  givenTwoFailedLoginsForAnotherUsername(): this {
    const first = AuthCredentialsMother.uniqueUsername();
    this.setups.push(async () => {
      await this.post('login', {
        username: first,
        password: 'wrongPass1',
      }).expect(401);
      await this.post('login', {
        username: first,
        password: 'wrongPass1',
      }).expect(401);
    });
    return this;
  }

  givenOneUsernameHasHitItsLoginLimit(): this {
    const blocked = AuthCredentialsMother.uniqueUsername();
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
        await this.post('login', {
          username: blocked,
          password: 'wrongPass1',
        }).expect(401);
      }
      await this.post('login', {
        username: blocked,
        password: 'wrongPass1',
      }).expect(429);
    });
    return this;
  }

  givenLoginLimitExhaustedWithAlternatingCase(): this {
    const account = AuthCredentialsMother.aValidAccount({
      password: 'wrongPass1',
    });
    this.credentials = account;
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
        const typed =
          attempt % 2 === 0 ? account.username.toUpperCase() : account.username;
        await this.post('login', {
          username: typed,
          password: 'wrongPass1',
        }).expect(401);
      }
    });
    return this;
  }

  givenThePerIpLoginLimitIsExhausted(): this {
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= LOGIN_IP_RATE_LIMIT.limit; attempt++) {
        await this.post('login', {
          username: AuthCredentialsMother.uniqueUsername(),
        }).expect(400);
      }
    });
    return this;
  }

  givenLoginLimitExhaustedForSame20CharPrefix(): this {
    const prefix = AuthCredentialsMother.aMaxLengthPrefix();
    this.credentials = { username: `${prefix}tail` };
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
        await this.post('login', { username: `${prefix}${attempt}` }).expect(
          400,
        );
      }
    });
    return this;
  }

  givenFiveInvalidRegistrationsFromThisIp(): this {
    const invalid = AuthCredentialsMother.anInvalidRegistration();
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await this.post('register', invalid).expect(400);
      }
    });
    return this;
  }

  givenRegisterLimitExhaustedViaForwardedFor(
    forwardedFor: (attempt: number) => string,
  ): this {
    const invalid = AuthCredentialsMother.anInvalidRegistration();
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= REGISTER_RATE_LIMIT.limit; attempt++) {
        await this.post('register', invalid)
          .set('X-Forwarded-For', forwardedFor(attempt))
          .expect(400);
      }
    });
    return this;
  }

  givenLoginIpLimitExhaustedViaForwardedFor(
    forwardedFor: (attempt: number) => string,
  ): this {
    this.setups.push(async () => {
      for (let attempt = 1; attempt <= LOGIN_IP_RATE_LIMIT.limit; attempt++) {
        await this.post('login', {
          username: AuthCredentialsMother.uniqueUsername(),
        })
          .set('X-Forwarded-For', forwardedFor(attempt))
          .expect(400);
      }
    });
    return this;
  }

  // --- WHEN ---

  async whenRegisteringWithUppercaseUsername(): Promise<this> {
    await this.prepare();
    const account = AuthCredentialsMother.aValidAccount();
    this.credentials = account;
    this.response = await this.post('register', {
      username: account.username.toUpperCase(),
      password: account.password,
    });
    return this;
  }

  async whenRegisteringTheSameUsernameInUppercase(): Promise<this> {
    await this.prepare();
    const account = this.requireCredentials();
    this.response = await this.post('register', {
      username: account.username.toUpperCase(),
      password: 'otherPass1',
    });
    return this;
  }

  async whenRegisteringWithAPasswordOver72Bytes(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.anOver72BytePasswordAccount(),
    );
    return this;
  }

  async whenRegisteringWithFourEmojisAsPassword(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.aFourEmojiPasswordAccount(),
    );
    return this;
  }

  async whenRegisteringWithEightCodePointHeartsAsPassword(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.anEightCodePointHeartPasswordAccount(),
    );
    return this;
  }

  async whenRegisteringWithATooLongUsername(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.aTooLongUsernameAccount(),
    );
    return this;
  }

  async whenRegisteringWithInvalidCredentials(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.anInvalidRegistration(),
    );
    return this;
  }

  async whenRegisteringViaForwardedFor(forwardedFor: string): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'register',
      AuthCredentialsMother.anInvalidRegistration(),
    ).set('X-Forwarded-For', forwardedFor);
    return this;
  }

  async whenTwoClientsRegisterBehindProxy(
    firstForwardedFor: string,
    secondForwardedFor: string,
  ): Promise<this> {
    await this.prepare();
    const invalid = AuthCredentialsMother.anInvalidRegistration();
    this.response = await this.post('register', invalid).set(
      'X-Forwarded-For',
      firstForwardedFor,
    );
    this.secondResponse = await this.post('register', invalid).set(
      'X-Forwarded-For',
      secondForwardedFor,
    );
    return this;
  }

  async whenLoggingInWithTheRightPassword(): Promise<this> {
    await this.prepare();
    this.response = await this.post('login', this.requireCredentials());
    return this;
  }

  async whenLoggingInWithWrongPasswordAndUnknownUser(): Promise<this> {
    await this.prepare();
    const account = this.requireCredentials();
    this.response = await this.post('login', {
      username: account.username,
      password: 'wrongPass1',
    });
    this.secondResponse = await this.post('login', {
      username: AuthCredentialsMother.uniqueUsername(),
      password: AUTH_E2E_PASSWORD,
    });
    return this;
  }

  async whenLoggingInWithExtraCharactersAppendedToPassword(): Promise<this> {
    await this.prepare();
    const account = this.requireCredentials();
    this.response = await this.post('login', {
      username: account.username,
      password: `${account.password ?? ''}extra`,
    });
    return this;
  }

  async whenLoggingInAgainForThatUsername(): Promise<this> {
    await this.prepare();
    this.response = await this.post('login', this.requireCredentials());
    return this;
  }

  async whenLoggingInForANewUsernameWithWrongPassword(): Promise<this> {
    await this.prepare();
    this.response = await this.post('login', {
      username: AuthCredentialsMother.uniqueUsername(),
      password: 'wrongPass1',
    });
    return this;
  }

  async whenLoggingInForThatUsernameInUppercase(): Promise<this> {
    await this.prepare();
    const account = this.requireCredentials();
    this.response = await this.post('login', {
      username: account.username.toUpperCase(),
      password: 'wrongPass1',
    });
    return this;
  }

  async whenLoggingInWithANewPasswordlessUsername(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'login',
      AuthCredentialsMother.aPasswordlessLogin(),
    );
    return this;
  }

  async whenLoggingInWithAMalformedUsername(): Promise<this> {
    await this.prepare();
    this.response = await this.post(
      'login',
      AuthCredentialsMother.aMalformedUsernameCredentials(),
    );
    return this;
  }

  async whenLoggingInViaForwardedFor(forwardedFor: string): Promise<this> {
    await this.prepare();
    this.response = await this.post('login', {
      username: AuthCredentialsMother.uniqueUsername(),
    }).set('X-Forwarded-For', forwardedFor);
    return this;
  }

  async whenTwoClientsLogInBehindProxy(
    firstForwardedFor: string,
    secondForwardedFor: string,
  ): Promise<this> {
    await this.prepare();
    this.response = await this.post('login', {
      username: AuthCredentialsMother.uniqueUsername(),
    }).set('X-Forwarded-For', firstForwardedFor);
    this.secondResponse = await this.post('login', {
      username: AuthCredentialsMother.uniqueUsername(),
    }).set('X-Forwarded-For', secondForwardedFor);
    return this;
  }

  async whenRefreshingWithTheValidToken(): Promise<this> {
    await this.prepare();
    this.response = await request(this.server())
      .post('/api/v1/auth/refresh')
      .set('Authorization', `Bearer ${this.requireToken()}`);
    return this;
  }

  async whenRefreshingWithATamperedToken(): Promise<this> {
    await this.prepare();
    const [header, payload, signature] = this.requireToken().split('.');
    const first = signature?.charAt(0) === 'A' ? 'B' : 'A';
    const tampered = `${header}.${payload}.${first}${signature?.slice(1)}`;
    this.response = await request(this.server())
      .post('/api/v1/auth/refresh')
      .set('Authorization', `Bearer ${tampered}`);
    return this;
  }

  async whenRefreshingWithoutAToken(): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).post('/api/v1/auth/refresh');
    return this;
  }

  // --- THEN ---

  thenRegistrationSucceededWithNormalizedSession(): this {
    const response = this.requireResponse();
    const account = this.requireCredentials();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      accessToken: expect.any(String) as string,
      expiresAt: expect.stringMatching(/Z$/) as string,
      user: {
        id: expect.any(String) as string,
        username: account.username,
        role: 'player',
      },
    });
    return this;
  }

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenItReturnsConflictForTakenUsername(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      statusCode: 409,
      message: 'username already taken',
    });
    return this;
  }

  thenItReturnsBadRequestDetail(field: string, issue?: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      details: [issue !== undefined ? { field, issue } : { field }],
    });
    return this;
  }

  thenItReturnsBadRequestForMissingPassword(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ statusCode: 400 });
    expect(response.body).toHaveProperty('details', [
      { field: 'password', issue: 'notEmpty' },
      { field: 'password', issue: 'string' },
    ]);
    return this;
  }

  thenLoginSucceededForThePlayer(): this {
    const response = this.requireResponse();
    const account = this.requireCredentials();
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      user: { username: account.username, role: 'player' },
    });
    return this;
  }

  thenBothLoginFailuresReturnGenericUnauthorized(): this {
    const wrongPassword = this.requireResponse();
    const unknownUser = this.requireSecondResponse();
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toMatchObject({
      message: 'invalid username or password',
    });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body).toMatchObject({
      message: 'invalid username or password',
    });
    return this;
  }

  thenLoginReturnsGenericUnauthorized(checkNoDetails = false): this {
    const response = this.requireResponse();
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid username or password',
    });
    if (checkNoDetails) {
      expect(response.body).toMatchObject({ statusCode: 401 });
      expect(response.body).not.toHaveProperty('details');
    }
    return this;
  }

  thenLoginIsRateLimitedWithoutIpHeaders(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.headers['x-ratelimit-limit']).toBeUndefined();
    expect(response.headers['x-ratelimit-remaining']).toBeUndefined();
    expect(response.body).toMatchObject({
      statusCode: 429,
      message: 'too many requests',
    });
    return this;
  }

  thenRateLimitedWithRetryAfter(checkMessage = true): this {
    const response = this.requireResponse();
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    if (checkMessage) {
      expect(response.body).toMatchObject({
        statusCode: 429,
        message: 'too many requests',
      });
    }
    return this;
  }

  thenPerUsernameRateLimitHeadersReportOneUsedAttempt(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(401);
    expect(response.headers['x-ratelimit-limit']).toBe(
      String(LOGIN_RATE_LIMIT.limit),
    );
    expect(response.headers['x-ratelimit-remaining']).toBe(
      String(LOGIN_RATE_LIMIT.limit - 1),
    );
    return this;
  }

  thenOnlyTheFirstClientWasRateLimited(): this {
    expect(this.requireResponse().status).toBe(429);
    expect(this.requireSecondResponse().status).toBe(400);
    return this;
  }

  thenRefreshReturnedANewTokenForTheUser(): this {
    const response = this.requireResponse();
    const account = this.requireCredentials();
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      accessToken: expect.any(String) as string,
      user: { username: account.username },
    });
    return this;
  }

  thenRefreshWasRejectedAsInvalidToken(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid or expired token',
    });
    return this;
  }

  async close(): Promise<void> {
    if (!this.app) {
      return;
    }
    await this.app.get(PrismaService).user.deleteMany({
      where: { username: { startsWith: AUTH_E2E_PREFIX } },
    });
    await this.app.close();
    this.app = undefined;
  }

  private async prepare(): Promise<void> {
    this.app = await createTestApp(
      this.trustProxyHops > 0 ? { trustProxyHops: this.trustProxyHops } : {},
    );
    for (const setup of this.setups) {
      await setup();
    }
  }

  private server(): ReturnType<NestExpressApplication['getHttpServer']> {
    if (!this.app) {
      throw new Error('The test app did not start');
    }
    return this.app.getHttpServer();
  }

  private post(path: string, body: object): request.Test {
    return request(this.server()).post(`/api/v1/auth/${path}`).send(body);
  }

  private requireCredentials(): AuthCredentials {
    if (!this.credentials) {
      throw new Error('No credentials were prepared for this scenario');
    }
    return this.credentials;
  }

  private requireToken(): string {
    if (!this.registeredToken) {
      throw new Error('No registered token was prepared for this scenario');
    }
    return this.registeredToken;
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }

  private requireSecondResponse(): request.Response {
    if (!this.secondResponse) {
      throw new Error('Expected a second response for this scenario');
    }
    return this.secondResponse;
  }
}
