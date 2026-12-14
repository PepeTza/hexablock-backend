import type { AddressInfo } from 'node:net';
import path from 'node:path';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { Verifier } from '@pact-foundation/pact';
import request from 'supertest';

import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import { SortLevelSpecMother } from '../sort-level-spec/sort-level-spec-mother';
import { PactContractMother, type PactAccount } from './pact-contract-mother';

/** The client's contract, copied unchanged from its `pacts/` (decision 13). */
const CLIENT_CONTRACT = path.resolve(
  __dirname,
  '../../pact/hexablock-client-hexablock-api.json',
);

/** One interaction Pact could not verify, as its report lists it. */
interface PactError {
  readonly interaction?: string;
  readonly mismatch?: {
    readonly mismatches?: { readonly mismatch?: string }[];
  };
}

/**
 * Pact rejects with its whole JSON report as the message. This keeps only
 * each broken interaction and why, one per line, so the test failure reads
 * like Pact's own summary; any other error keeps its message.
 */
function brokenInteractions(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  try {
    const report = JSON.parse(message) as { errors?: PactError[] };
    if (report.errors === undefined) return message;
    return report.errors
      .map(({ interaction, mismatch }) => {
        const why = (mismatch?.mismatches ?? [])
          .map((each) => each.mismatch)
          .join('; ');
        return `${interaction ?? 'unknown interaction'}: ${why}`;
      })
      .join('\n');
  } catch {
    return message;
  }
}

/**
 * Testing API for the provider side of the Pact contract (D-05):
 * `givenTheClientContract()` records the contract path; `whenItIsReplayed()`
 * boots the real API, registers the contract accounts once, replays every
 * interaction against the test database and captures any failure;
 * `thenEveryInteractionIsSatisfied()` asserts synchronously; `close()`
 * removes every contract row and closes the NestJS app.
 */
export class PactProviderTestAPI {
  private readonly player = PactContractMother.player();
  private readonly admin = PactContractMother.admin();
  private contract: string | null = null;
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private playerToken = '';
  private adminToken = '';
  /** Why the replay failed, or `null` when every interaction passed. */
  private failure: string | null = null;

  givenTheClientContract(): this {
    this.contract = CLIENT_CONTRACT;
    return this;
  }

  /** Pact replays every interaction of the contract against the real API. */
  async whenItIsReplayed(): Promise<this> {
    if (this.contract === null) {
      throw new Error('PactProviderTestAPI: call givenTheClientContract first');
    }
    const app = await createTestApp();
    this.app = app;
    const prisma = app.get(PrismaService);
    this.prisma = prisma;

    await this.cleanUp();
    // Register each contract account once, never per interaction: the
    // register limit is 5 per minute per IP, and a duplicate name is a 409.
    this.playerToken = await this.register(this.player);
    await this.register(this.admin);
    await prisma.user.update({
      where: { username: this.admin.username },
      data: { role: 'admin' },
    });
    // Log in again so the token carries the admin role.
    this.adminToken = await this.logIn(this.admin);
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    const verifier = new Verifier({
      provider: 'hexablock-api',
      providerBaseUrl: baseUrl,
      pactUrls: [this.contract],
      stateHandlers: {
        'a player exists': () => this.resetPlayer(),
        'a player exists who has not submitted this session': () =>
          this.resetPlayer(),
        'a player has Hexa Lines progress': () =>
          this.givenLinesProgressOfThePlayer(),
        'a hexa-sort level is published': () => this.givenAPublishedSortLevel(),
      },
      // The contract's example token is swapped for the player's real one.
      requestFilter: (req, _res, next) => {
        if (req.headers.authorization !== undefined) {
          req.headers.authorization = `Bearer ${this.playerToken}`;
        }
        next();
      },
    });
    this.failure = null;
    try {
      await verifier.verifyProvider();
    } catch (error) {
      this.failure = brokenInteractions(error);
    }
    return this;
  }

  /** Every interaction got the answer the client needs. */
  thenEveryInteractionIsSatisfied(): this {
    expect(this.failure).toBeNull();
    return this;
  }

  /** Deletes every row the contract's accounts own and closes the API. */
  async close(): Promise<void> {
    if (this.prisma !== undefined) {
      await this.cleanUp();
    }
    if (this.app !== undefined) {
      await this.app.close();
      this.app = undefined;
      this.prisma = undefined;
    }
  }

  private async cleanUp(): Promise<void> {
    const prisma = this.requirePrisma();
    const names = [this.player.username, this.admin.username];
    const owners = { user: { username: { in: names } } };
    await prisma.scoreSubmission.deleteMany({ where: owners });
    await this.forgetTheContractScore();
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

  /** Provider state: the player's data from earlier interactions is gone. */
  private async resetPlayer(): Promise<void> {
    const prisma = this.requirePrisma();
    const owners = { user: { username: this.player.username } };
    await prisma.scoreSubmission.deleteMany({ where: owners });
    await this.forgetTheContractScore();
    await prisma.leaderboardEntry.deleteMany({ where: owners });
    await prisma.levelProgress.deleteMany({ where: owners });
    await prisma.playerProgress.deleteMany({ where: owners });
  }

  /** Provider state: the player has stored Hexa Lines progress. */
  private async givenLinesProgressOfThePlayer(): Promise<void> {
    await this.resetPlayer();
    await request(this.server())
      .put('/api/v1/progress/hexa-lines')
      .set('Authorization', `Bearer ${this.playerToken}`)
      .send(PactContractMother.linesProgress())
      .expect(200);
  }

  /**
   * Provider state: the admin published a Sort level. It publishes one more
   * level each time it runs; the admin's levels are deleted in `cleanUp()`.
   */
  private async givenAPublishedSortLevel(): Promise<void> {
    await request(this.server())
      .post('/api/v1/levels/hexa-sort')
      .set('Authorization', `Bearer ${this.adminToken}`)
      .send({
        schemaVersion: 1,
        spec: SortLevelSpecMother.contractExample(),
        seedConfig: { mode: 'random' },
      })
      .expect(201);
  }

  /** The API accepts a `sessionId` once, so the contract's score is deleted. */
  private async forgetTheContractScore(): Promise<void> {
    await this.requirePrisma().scoreSubmission.deleteMany({
      where: { sessionId: PactContractMother.scoreSessionId() },
    });
  }

  private async register(account: PactAccount): Promise<string> {
    const response = await request(this.server())
      .post('/api/v1/auth/register')
      .send(account)
      .expect(201);
    return (response.body as { accessToken: string }).accessToken;
  }

  private async logIn(account: PactAccount): Promise<string> {
    const response = await request(this.server())
      .post('/api/v1/auth/login')
      .send(account)
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }

  private server(): ReturnType<NestExpressApplication['getHttpServer']> {
    if (!this.app) {
      throw new Error('The test app did not start');
    }
    return this.app.getHttpServer();
  }

  private requirePrisma(): PrismaService {
    if (!this.prisma) {
      throw new Error('The test app did not start');
    }
    return this.prisma;
  }
}
