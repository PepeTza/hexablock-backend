import path from 'node:path';
import type { AddressInfo } from 'node:net';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { Verifier } from '@pact-foundation/pact';
import request from 'supertest';

import { PrismaService } from '../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../create-test-app';

/**
 * The data the client's contract examples name (client
 * `test/builders/api-contract-mother.ts`): the provider states create it.
 */
const PLAYER = { username: 'pact_player', password: 's3cretPass' };
const ADMIN = { username: 'pact_admin', password: 's3cretPass' };
const SCORE_SESSION_ID = '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f';
const SORT_SPEC = {
  radius: 2,
  blocked: [{ q: 0, r: 0 }],
  initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
  colors: 4,
  tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
  goals: 5,
};
const CONTRACT = path.resolve(__dirname, 'hexablock-client-hexablock-api.json');

/**
 * Provider side of the Pact contract (D-05, decision 13): Pact replays every
 * interaction the client recorded against the real API and its test
 * database, and fails if an answer breaks the shape the client needs. The
 * contract file is copied unchanged from the client's `pacts/`.
 */
describe('Pact contract of hexablock-client', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let playerToken = '';
  let adminToken = '';

  function api(): ReturnType<NestExpressApplication['getHttpServer']> {
    return app.getHttpServer();
  }

  /** Deletes every row the contract's users own, so each run starts clean. */
  async function forgetContractData(): Promise<void> {
    const names = [PLAYER.username, ADMIN.username];
    const owners = { user: { username: { in: names } } };
    await prisma.scoreSubmission.deleteMany({ where: owners });
    await prisma.scoreSubmission.deleteMany({
      where: { sessionId: SCORE_SESSION_ID },
    });
    await prisma.leaderboardEntry.deleteMany({ where: owners });
    await prisma.levelProgress.deleteMany({ where: owners });
    await prisma.playerProgress.deleteMany({ where: owners });
    await prisma.seedConfig.deleteMany({
      where: { updater: { username: { in: names } } },
    });
    await prisma.level.deleteMany({
      where: { publisher: { username: { in: names } } },
    });
    await prisma.user.deleteMany({ where: { username: { in: names } } });
  }

  /** Registers an account and returns its token. */
  async function register(account: typeof PLAYER): Promise<string> {
    const response = await request(api())
      .post('/api/v1/auth/register')
      .send(account)
      .expect(201);
    return (response.body as { accessToken: string }).accessToken;
  }

  /** The player's data from earlier interactions is gone; the account stays. */
  async function resetPlayer(): Promise<void> {
    const owners = { user: { username: PLAYER.username } };
    await prisma.scoreSubmission.deleteMany({ where: owners });
    await prisma.scoreSubmission.deleteMany({
      where: { sessionId: SCORE_SESSION_ID },
    });
    await prisma.leaderboardEntry.deleteMany({ where: owners });
    await prisma.levelProgress.deleteMany({ where: owners });
    await prisma.playerProgress.deleteMany({ where: owners });
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await forgetContractData();
    // One registration each, never per interaction: the register limit is
    // 5 per minute per IP, and a second registration of a name is a 409.
    playerToken = await register(PLAYER);
    await register(ADMIN);
    await prisma.user.update({
      where: { username: ADMIN.username },
      data: { role: 'admin' },
    });
    // Log in again so the token carries the admin role.
    const login = await request(api())
      .post('/api/v1/auth/login')
      .send(ADMIN)
      .expect(200);
    adminToken = (login.body as { accessToken: string }).accessToken;
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    // A failed `beforeAll` leaves no app: keep its error, not a TypeError.
    if (app === undefined) return;
    await forgetContractData();
    await app.close();
  });

  it('should_satisfy_every_interaction_when_the_client_contract_is_replayed', async () => {
    // Arrange
    const verifier = new Verifier({
      provider: 'hexablock-api',
      providerBaseUrl: baseUrl,
      pactUrls: [CONTRACT],
      stateHandlers: {
        'a player exists': resetPlayer,
        'a player exists who has not submitted this session': resetPlayer,
        'a player has Hexa Lines progress': async () => {
          await resetPlayer();
          await request(api())
            .put('/api/v1/progress/hexa-lines')
            .set('Authorization', `Bearer ${playerToken}`)
            .send({ gameId: 'hexa-lines', bestScore: 900, levels: [] })
            .expect(200);
        },
        // Publishes one more level each time it runs; the admin's levels
        // are deleted at the end.
        'a hexa-sort level is published': async () => {
          await request(api())
            .post('/api/v1/levels/hexa-sort')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              schemaVersion: 1,
              spec: SORT_SPEC,
              seedConfig: { mode: 'random' },
            })
            .expect(201);
        },
      },
      // The contract's example token is swapped for the player's real one.
      requestFilter: (req, _res, next) => {
        if (req.headers.authorization !== undefined) {
          req.headers.authorization = `Bearer ${playerToken}`;
        }
        next();
      },
    });

    // Act and Assert: rejects, naming each broken interaction, on a mismatch.
    await expect(verifier.verifyProvider()).resolves.toBeDefined();
  }, 60_000);
});
