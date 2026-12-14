import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import {
  LOGIN_IP_RATE_LIMIT,
  LOGIN_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from '../src/adapters/http/auth/auth-rate-limit';
import { MAX_USERNAME_LENGTH } from '../src/domain/user/username';
import { PrismaService } from '../src/frameworks/prisma/prisma.service';
import { createTestApp } from './create-test-app';

// Every user this file creates starts with this prefix, so it can delete them.
const PREFIX = 'e2e_auth_';
const PASSWORD = 's3cretPass';

/** A unique username for each test, within the 20-character limit. */
function uniqueName(): string {
  return `${PREFIX}${Math.random().toString(36).slice(2, 10)}`;
}

describe('Auth (e2e)', () => {
  let app: NestExpressApplication | undefined;

  // A new app per test also gives each test fresh rate-limit counters.
  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    // If the app failed to start, let that error show instead of a new one.
    if (!app) {
      return;
    }
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    await app.close();
    app = undefined;
  });

  function server(): ReturnType<NestExpressApplication['getHttpServer']> {
    if (!app) {
      throw new Error('The test app did not start');
    }
    return app.getHttpServer();
  }

  function post(path: string, body: object): request.Test {
    return request(server()).post(`/api/v1/auth/${path}`).send(body);
  }

  it('should_return_201_and_a_token_when_registering', async () => {
    // Arrange
    const username = uniqueName();

    // Act
    const response = await post('register', {
      username: username.toUpperCase(),
      password: PASSWORD,
    });

    // Assert
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      accessToken: expect.any(String) as string,
      expiresAt: expect.stringMatching(/Z$/) as string,
      user: { id: expect.any(String) as string, username, role: 'player' },
    });
  });

  it('should_return_409_when_registering_a_taken_username_in_other_case', async () => {
    // Arrange
    const username = uniqueName();
    await post('register', { username, password: PASSWORD }).expect(201);

    // Act
    const response = await post('register', {
      username: username.toUpperCase(),
      password: 'otherPass1',
    });

    // Assert
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      statusCode: 409,
      message: 'username already taken',
    });
  });

  it('should_return_400_with_details_when_the_password_has_more_than_72_bytes', async () => {
    // Arrange: 40 characters, but 80 bytes, since each 'ñ' takes 2 in UTF-8.
    const password = 'ñ'.repeat(40);

    // Act
    const response = await post('register', {
      username: uniqueName(),
      password,
    });

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      details: [{ field: 'password', issue: 'byteLength' }],
    });
  });

  it('should_return_400_with_details_when_4_emojis_are_fewer_than_8_characters', async () => {
    // Arrange: 4 characters, though `.length` counts 8 UTF-16 units.
    const password = '😀'.repeat(4);

    // Act
    const response = await post('register', {
      username: uniqueName(),
      password,
    });

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      details: [{ field: 'password', issue: 'minLength' }],
    });
  });

  it('should_register_when_the_password_has_8_code_points_with_variation_selectors', async () => {
    // Arrange: '❤️' is two code points (U+2764 U+FE0F), so 4 of them make 8
    // characters as the domain and the client count them.
    const password = '❤️'.repeat(4);

    // Act
    const response = await post('register', {
      username: uniqueName(),
      password,
    });

    // Assert
    expect(response.status).toBe(201);
  });

  it('should_return_400_with_details_when_the_username_is_one_character_too_long', async () => {
    // Arrange: valid characters, one more than the domain's maximum.
    const username = `${PREFIX}${'x'.repeat(MAX_USERNAME_LENGTH - PREFIX.length + 1)}`;

    // Act
    const response = await post('register', { username, password: PASSWORD });

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      statusCode: 400,
      details: [{ field: 'username' }],
    });
  });

  it('should_return_200_when_logging_in_with_the_right_password', async () => {
    // Arrange
    const username = uniqueName();
    await post('register', { username, password: PASSWORD }).expect(201);

    // Act
    const response = await post('login', { username, password: PASSWORD });

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ user: { username, role: 'player' } });
  });

  it('should_return_401_with_a_generic_message_when_the_password_is_wrong', async () => {
    // Arrange
    const username = uniqueName();
    await post('register', { username, password: PASSWORD }).expect(201);

    // Act
    const wrongPassword = await post('login', {
      username,
      password: 'wrongPass1',
    });
    const unknownUser = await post('login', {
      username: uniqueName(),
      password: PASSWORD,
    });

    // Assert: both failures look exactly the same to the client.
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toMatchObject({
      message: 'invalid username or password',
    });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body).toMatchObject({
      message: 'invalid username or password',
    });
  });

  it('should_return_401_when_logging_in_with_the_password_plus_extra_characters', async () => {
    // Arrange: a 72-byte password, the longest register accepts.
    const username = uniqueName();
    const password = 'p'.repeat(72);
    await post('register', { username, password }).expect(201);

    // Act: bcrypt alone would ignore the extra characters and accept it.
    const response = await post('login', {
      username,
      password: `${password}extra`,
    });

    // Assert
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid username or password',
    });
  });

  it('should_return_429_with_retry_after_on_the_sixth_login_attempt_in_a_minute', async () => {
    // Arrange
    const username = uniqueName();
    for (let attempt = 1; attempt <= 5; attempt++) {
      await post('login', { username, password: 'wrongPass1' }).expect(401);
    }

    // Act
    const response = await post('login', { username, password: 'wrongPass1' });

    // Assert: no rate-limit headers of the per-IP counter, which still had room.
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.headers['x-ratelimit-limit']).toBeUndefined();
    expect(response.headers['x-ratelimit-remaining']).toBeUndefined();
    expect(response.body).toMatchObject({
      statusCode: 429,
      message: 'too many requests',
    });
  });

  it('should_report_the_per_username_counter_when_a_login_is_not_a_429', async () => {
    // Arrange (#123): two attempts for one name, one for another, same IP.
    const first = uniqueName();
    await post('login', { username: first, password: 'wrongPass1' }).expect(
      401,
    );
    await post('login', { username: first, password: 'wrongPass1' }).expect(
      401,
    );

    // Act
    const response = await post('login', {
      username: uniqueName(),
      password: 'wrongPass1',
    });

    // Assert: the IP has spent 3 attempts, the new name only 1.
    expect(response.status).toBe(401);
    expect(response.headers['x-ratelimit-limit']).toBe(
      String(LOGIN_RATE_LIMIT.limit),
    );
    expect(response.headers['x-ratelimit-remaining']).toBe(
      String(LOGIN_RATE_LIMIT.limit - 1),
    );
  });

  it('should_not_block_another_user_from_the_same_ip_when_one_user_hits_429', async () => {
    // Arrange: both users log in from the same IP (the test client).
    const blocked = uniqueName();
    const other = uniqueName();
    for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
      await post('login', { username: blocked, password: 'wrongPass1' }).expect(
        401,
      );
    }
    await post('login', { username: blocked, password: 'wrongPass1' }).expect(
      429,
    );

    // Act
    const response = await post('login', {
      username: other,
      password: 'wrongPass1',
    });

    // Assert: the other user still gets an answer about the password.
    expect(response.status).toBe(401);
  });

  it('should_return_429_when_the_same_username_is_typed_in_different_cases', async () => {
    // Arrange: the attempts alternate the case of the same name.
    const username = uniqueName();
    for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
      const typed = attempt % 2 === 0 ? username.toUpperCase() : username;
      await post('login', { username: typed, password: 'wrongPass1' }).expect(
        401,
      );
    }

    // Act
    const response = await post('login', {
      username: username.toUpperCase(),
      password: 'wrongPass1',
    });

    // Assert
    expect(response.status).toBe(429);
  });

  it('should_return_429_when_one_ip_goes_over_the_per_ip_login_limit', async () => {
    // Arrange: a new name each time, so only the per-IP limit can stop it.
    // Without a password the answer is a fast 400, but the limit runs first.
    for (let attempt = 1; attempt <= LOGIN_IP_RATE_LIMIT.limit; attempt++) {
      await post('login', { username: uniqueName() }).expect(400);
    }

    // Act
    const response = await post('login', { username: uniqueName() });

    // Assert
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.body).toMatchObject({
      statusCode: 429,
      message: 'too many requests',
    });
  });

  it('should_share_one_counter_when_usernames_differ_only_after_the_longest_valid_name', async () => {
    // Arrange: names longer than the limit, equal in their first 20 characters.
    const first20 = PREFIX.padEnd(MAX_USERNAME_LENGTH, 'x');
    for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt++) {
      await post('login', { username: `${first20}${attempt}` }).expect(400);
    }

    // Act
    const response = await post('login', { username: `${first20}tail` });

    // Assert: counted as the same name, so the per-name limit applies.
    expect(response.status).toBe(429);
  });

  it('should_return_401_when_logging_in_with_a_badly_formatted_username', async () => {
    // Arrange: a name register would reject; login must not explain the rules.
    const username = 'not a valid name!';

    // Act
    const response = await post('login', { username, password: PASSWORD });

    // Assert
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      statusCode: 401,
      message: 'invalid username or password',
    });
    expect(response.body).not.toHaveProperty('details');
  });

  it('should_return_400_when_the_login_body_has_no_password', async () => {
    // Arrange
    const username = uniqueName();

    // Act
    const response = await post('login', { username });

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ statusCode: 400 });
    // The DTO reports each rule the missing password breaks, and only those.
    expect(response.body).toHaveProperty('details', [
      { field: 'password', issue: 'notEmpty' },
      { field: 'password', issue: 'string' },
    ]);
  });

  it('should_return_200_with_a_new_token_when_refreshing_with_a_valid_token', async () => {
    // Arrange
    const username = uniqueName();
    const registered = await post('register', {
      username,
      password: PASSWORD,
    }).expect(201);
    const { accessToken } = registered.body as { accessToken: string };

    // Act
    const response = await request(server())
      .post('/api/v1/auth/refresh')
      .set('Authorization', `Bearer ${accessToken}`);

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      accessToken: expect.any(String) as string,
      user: { username },
    });
  });

  it('should_return_401_when_refreshing_with_a_tampered_token', async () => {
    // Arrange: a real token with the first character of its signature
    // changed (the last one may only hold padding bits).
    const registered = await post('register', {
      username: uniqueName(),
      password: PASSWORD,
    }).expect(201);
    const { accessToken } = registered.body as { accessToken: string };
    const [header, payload, signature] = accessToken.split('.');
    const first = signature?.charAt(0) === 'A' ? 'B' : 'A';
    const tampered = `${header}.${payload}.${first}${signature?.slice(1)}`;

    // Act
    const response = await request(server())
      .post('/api/v1/auth/refresh')
      .set('Authorization', `Bearer ${tampered}`);

    // Assert
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid or expired token',
    });
  });

  it('should_return_429_on_the_sixth_registration_from_one_ip_in_a_minute', async () => {
    // Arrange: invalid bodies still count, since the limit runs before the
    // validation, and they create no users.
    const invalid = { username: 'ab', password: 'short' };
    for (let attempt = 1; attempt <= 5; attempt++) {
      await post('register', invalid).expect(400);
    }

    // Act
    const response = await post('register', invalid);

    // Assert
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  describe('behind a proxy', () => {
    const invalid = { username: 'ab', password: 'short' };

    /** Replaces the app with one that trusts `hops` proxies, as Render. */
    async function trustProxies(hops: number): Promise<void> {
      await app?.close();
      app = await createTestApp({ trustProxyHops: hops });
    }

    /** A register attempt whose X-Forwarded-For header is `forwardedFor`. */
    function registerVia(forwardedFor: string): request.Test {
      return post('register', invalid).set('X-Forwarded-For', forwardedFor);
    }

    /** Uses up the register limit (decision 21) with `forwardedFor`. */
    async function exhaustLimit(forwardedFor: (n: number) => string) {
      for (let attempt = 1; attempt <= REGISTER_RATE_LIMIT.limit; attempt++) {
        await registerVia(forwardedFor(attempt)).expect(400);
      }
    }

    it('should_count_register_limits_per_client_ip_behind_a_proxy', async () => {
      // Arrange: the proxy appends each client's IP.
      await trustProxies(1);
      await exhaustLimit(() => '203.0.113.10');

      // Act
      const sameClient = await registerVia('203.0.113.10');
      const otherClient = await registerVia('203.0.113.20');

      // Assert: only the first client is limited.
      expect(sameClient.status).toBe(429);
      expect(otherClient.status).toBe(400);
    });

    it('should_count_the_proxy_added_address_when_a_client_prepends_a_fake_one', async () => {
      // Arrange: the client writes a new fake IP each time; the proxy still
      // appends the real one last.
      await trustProxies(1);
      await exhaustLimit((n) => `198.51.100.${n}, 203.0.113.10`);

      // Act
      const response = await registerVia('198.51.100.99, 203.0.113.10');

      // Assert: counted against the real IP, so the fake ones do not help.
      expect(response.status).toBe(429);
    });

    it('should_not_block_another_ip_when_one_ip_hits_the_login_ip_limit', async () => {
      // Arrange: one client tries a new name each time until its IP is limited.
      await trustProxies(1);
      const loginVia = (forwardedFor: string) =>
        post('login', { username: uniqueName() }).set(
          'X-Forwarded-For',
          forwardedFor,
        );
      for (let attempt = 1; attempt <= LOGIN_IP_RATE_LIMIT.limit; attempt++) {
        await loginVia('203.0.113.10').expect(400);
      }

      // Act
      const sameClient = await loginVia('203.0.113.10');
      const otherClient = await loginVia('203.0.113.20');

      // Assert: only the first client is limited.
      expect(sameClient.status).toBe(429);
      expect(otherClient.status).toBe(400);
    });

    it('should_count_one_ipv6_block_as_one_ip_for_the_login_ip_limit', async () => {
      // Arrange: one client changes its address inside its /64 on every try.
      await trustProxies(1);
      const loginVia = (forwardedFor: string) =>
        post('login', { username: uniqueName() }).set(
          'X-Forwarded-For',
          forwardedFor,
        );
      for (let attempt = 1; attempt <= LOGIN_IP_RATE_LIMIT.limit; attempt++) {
        await loginVia(`2001:db8::${attempt.toString(16)}`).expect(400);
      }

      // Act
      const response = await loginVia('2001:db8::ff');

      // Assert: every address of the block shares the per-IP counter.
      expect(response.status).toBe(429);
    });

    it('should_ignore_x_forwarded_for_when_no_proxy_is_trusted', async () => {
      // Arrange: the default app trusts no proxy; a client fakes its IP.
      await exhaustLimit((n) => `198.51.100.${n}`);

      // Act
      const response = await registerVia('198.51.100.99');

      // Assert: every attempt counted against the real connection.
      expect(response.status).toBe(429);
    });
  });

  it('should_return_401_when_refreshing_without_a_token', async () => {
    // Act
    const response = await request(server()).post('/api/v1/auth/refresh');

    // Assert
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid or expired token',
    });
  });
});
