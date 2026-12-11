import type { NestExpressApplication } from '@nestjs/platform-express';
import type { BoardConfig as BoardConfigRow } from '@prisma/client';
import request from 'supertest';

import { PrismaService } from '../src/frameworks/prisma/prisma.service';
import { createTestApp } from './create-test-app';

// Every user this file creates starts with this prefix, so it can delete them.
const PREFIX = 'e2e_board_';
const PASSWORD = 's3cretPass';
const RADIUS_RULE = 'radius must be an integer from 2 to 6';

interface Account {
  readonly id: string;
  readonly token: string;
}

function uniqueName(): string {
  return `${PREFIX}${Math.random().toString(36).slice(2, 10)}`;
}

describe('Board config (e2e)', () => {
  let app: NestExpressApplication | undefined;
  let prisma: PrismaService;
  // The Merge row a test removed; put back after it so no other test or run
  // sees this file's data.
  let removedRows: BoardConfigRow[] = [];

  beforeEach(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    // Every test starts from no Merge config.
    const where = { gameId: 'hexa_merge' } as const;
    removedRows = await prisma.boardConfig.findMany({ where });
    await prisma.boardConfig.deleteMany({ where });
  });

  afterEach(async () => {
    if (!app) {
      return;
    }
    const byPrefix = { username: { startsWith: PREFIX } };
    await prisma.boardConfig.deleteMany({ where: { updater: byPrefix } });
    await prisma.user.deleteMany({ where: byPrefix });
    await prisma.boardConfig.createMany({ data: removedRows });
    removedRows = [];
    await app.close();
    app = undefined;
  });

  function server(): ReturnType<NestExpressApplication['getHttpServer']> {
    if (!app) {
      throw new Error('The test app did not start');
    }
    return app.getHttpServer();
  }

  async function register(): Promise<Account> {
    const response = await request(server())
      .post('/api/v1/auth/register')
      .send({ username: uniqueName(), password: PASSWORD })
      .expect(201);
    const body = response.body as { accessToken: string; user: { id: string } };
    return { id: body.user.id, token: body.accessToken };
  }

  async function registerAdmin(): Promise<Account> {
    const username = uniqueName();
    await request(server())
      .post('/api/v1/auth/register')
      .send({ username, password: PASSWORD })
      .expect(201);
    await prisma.user.update({ where: { username }, data: { role: 'admin' } });
    // Log in again so the token carries the new role.
    const response = await request(server())
      .post('/api/v1/auth/login')
      .send({ username, password: PASSWORD })
      .expect(200);
    const body = response.body as { accessToken: string; user: { id: string } };
    return { id: body.user.id, token: body.accessToken };
  }

  function configure(
    account: Account | null,
    gameId: string,
    body: object,
  ): request.Test {
    const call = request(server()).put(`/api/v1/board-config/${gameId}`);
    return account
      ? call.set('Authorization', `Bearer ${account.token}`).send(body)
      : call.send(body);
  }

  it('should_return_the_radius_2_board_with_null_updated_at_when_never_configured', async () => {
    // Act: public, no token.
    const response = await request(server()).get(
      '/api/v1/board-config/hexa-merge',
    );

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      gameId: 'hexa-merge',
      config: { radius: 2 },
      updatedAt: null,
    });
  });

  it('should_create_then_update_the_board_and_record_the_admin_when_an_admin_puts_it', async () => {
    // Arrange
    const admin = await registerAdmin();

    // Act
    const created = await configure(admin, 'hexa-merge', { radius: 3 });
    const updated = await configure(admin, 'hexa-merge', { radius: 6 });
    const read = await request(server()).get('/api/v1/board-config/hexa-merge');

    // Assert
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({
      gameId: 'hexa-merge',
      config: { radius: 3 },
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ config: { radius: 6 } });
    expect((updated.body as { updatedAt: string | null }).updatedAt).not.toBe(
      null,
    );
    expect(read.body).toEqual(updated.body);
    const rows = await prisma.boardConfig.findMany({
      where: { gameId: 'hexa_merge' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ radius: 6, updatedBy: admin.id });
  });

  it('should_return_401_when_putting_without_a_token', async () => {
    // Act
    const response = await configure(null, 'hexa-merge', { radius: 3 });

    // Assert
    expect(response.status).toBe(401);
  });

  it('should_return_403_when_a_player_puts_a_board', async () => {
    // Arrange
    const player = await register();

    // Act
    const response = await configure(player, 'hexa-merge', { radius: 3 });

    // Assert
    expect(response.status).toBe(403);
  });

  it.each<[string, object]>([
    ['the radius is above the range', { radius: 7 }],
    ['the radius is below the range', { radius: 1 }],
    ['the radius is a decimal', { radius: 2.5 }],
    ['the radius is a string', { radius: '3' }],
    ['the radius is missing', {}],
  ])('should_return_400_with_the_radius_rule_when_%s', async (_case, body) => {
    // Arrange
    const admin = await registerAdmin();

    // Act
    const response = await configure(admin, 'hexa-merge', body);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      message: RADIUS_RULE,
      details: [{ field: 'radius', issue: 'boardRadius' }],
    });
  });

  it.each([
    ['hexa-sort, which has no board config', 'hexa-sort'],
    ['an unknown game', 'tetris'],
  ])('should_return_400_when_reading_%s', async (_case, gameId) => {
    // Act
    const response = await request(server()).get(
      `/api/v1/board-config/${gameId}`,
    );

    // Assert
    expect(response.status).toBe(400);
  });

  it.each([
    ['hexa-sort, which has no board config', 'hexa-sort'],
    ['an unknown game', 'tetris'],
  ])('should_return_400_when_putting_%s', async (_case, gameId) => {
    // Arrange
    const admin = await registerAdmin();

    // Act
    const response = await configure(admin, gameId, { radius: 3 });

    // Assert
    expect(response.status).toBe(400);
  });
});
