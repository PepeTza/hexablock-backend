import path from 'node:path';
import type { AddressInfo } from 'node:net';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { Verifier } from '@pact-foundation/pact';
import request from 'supertest';

import { PrismaService } from '../../src/frameworks/prisma/prisma.service';
import { type PactAccount, PactContractMother } from './pact-contract-mother';
import { SortLevelSpecMother } from './sort-level-spec-mother';

/** The client's contract, copied unchanged from its `pacts/` (decision 13). */
const CLIENT_CONTRACT = path.resolve(
  __dirname,
  '../pact/hexablock-client-hexablock-api.json',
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
 * Testing API (Builder, Clean Architecture Ch. 28) for the provider side of
 * the Pact contract (D-05): sets up the provider states the client's
 * contract names, replays every interaction against the real API and its
 * test database, and removes the contract's accounts in `cleanUp()`. Prisma,
 * supertest and Pact's `Verifier` stay here, out of the test.
 */
export class PactProviderWorld {
  private readonly prisma: PrismaService;
  private readonly player = PactContractMother.player();
  private readonly admin = PactContractMother.admin();
  private contract: string | null = null;
  private baseUrl = '';
  private playerToken = '';
  private adminToken = '';
  /** Why the replay failed, or `null` when every interaction passed. */
  private failure: string | null = null;

  constructor(private readonly app: NestExpressApplication) {
    this.prisma = app.get(PrismaService);
  }

  /**
   * The client's contract, and the accounts its examples use. Each account
   * is registered once, never per interaction: the register limit is 5 per
   * minute per IP, and a second registration of a name is a 409.
   */
  async givenTheClientContract(): Promise<this> {
    await this.cleanUp();
    this.playerToken = await this.register(this.player);
    await this.register(this.admin);
    await this.prisma.user.update({
      where: { username: this.admin.username },
      data: { role: 'admin' },
    });
    // Log in again so the token carries the admin role.
    this.adminToken = await this.logIn(this.admin);
    await this.app.listen(0, '127.0.0.1');
    const { port } = this.app.getHttpServer().address() as AddressInfo;
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.contract = CLIENT_CONTRACT;
    return this;
  }

  /** Pact replays every interaction of the contract against the API. */
  async whenItIsReplayed(): Promise<this> {
    if (this.contract === null) {
      throw new Error('PactProviderWorld: call givenTheClientContract first');
    }
    const verifier = new Verifier({
      provider: 'hexablock-api',
      providerBaseUrl: this.baseUrl,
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
  thenEveryInteractionIsSatisfied(): void {
    expect(this.failure).toBeNull();
  }

  /** Deletes every row the contract's accounts own, so each run starts clean. */
  async cleanUp(): Promise<void> {
    const names = [this.player.username, this.admin.username];
    const owners = { user: { username: { in: names } } };
    await this.prisma.scoreSubmission.deleteMany({ where: owners });
    await this.forgetTheContractScore();
    await this.prisma.leaderboardEntry.deleteMany({ where: owners });
    await this.prisma.levelProgress.deleteMany({ where: owners });
    await this.prisma.playerProgress.deleteMany({ where: owners });
    await this.prisma.seedConfig.deleteMany({
      where: { updater: { username: { in: names } } },
    });
    await this.prisma.level.deleteMany({
      where: { publisher: { username: { in: names } } },
    });
    await this.prisma.user.deleteMany({ where: { username: { in: names } } });
  }

  /** Provider state: the player's data from earlier interactions is gone. */
  private async resetPlayer(): Promise<void> {
    const owners = { user: { username: this.player.username } };
    await this.prisma.scoreSubmission.deleteMany({ where: owners });
    await this.forgetTheContractScore();
    await this.prisma.leaderboardEntry.deleteMany({ where: owners });
    await this.prisma.levelProgress.deleteMany({ where: owners });
    await this.prisma.playerProgress.deleteMany({ where: owners });
  }

  /** Provider state: the player has stored Hexa Lines progress. */
  private async givenLinesProgressOfThePlayer(): Promise<void> {
    await this.resetPlayer();
    await request(this.app.getHttpServer())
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
    await request(this.app.getHttpServer())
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
    await this.prisma.scoreSubmission.deleteMany({
      where: { sessionId: PactContractMother.scoreSessionId() },
    });
  }

  /** Registers an account and returns its token. */
  private async register(account: PactAccount): Promise<string> {
    const response = await request(this.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(account)
      .expect(201);
    return (response.body as { accessToken: string }).accessToken;
  }

  /** Logs an account in and returns its token. */
  private async logIn(account: PactAccount): Promise<string> {
    const response = await request(this.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send(account)
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }
}
