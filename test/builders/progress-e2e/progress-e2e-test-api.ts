import { randomBytes, randomInt } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import {
  ProgressPayloadMother,
  type ProgressSyncPayload,
} from './progress-payload-mother';

const PREFIX = 'e2e_prog_';
const PASSWORD = 's3cretPass';

interface Player {
  readonly id: string;
  readonly token: string;
}

interface ProgressBody {
  readonly gameId: string;
  readonly bestScore: number;
  readonly levels: readonly {
    levelId: string;
    bestScore: number;
    stars: number | null;
  }[];
  readonly updatedAt: string;
}

type LevelRef = 'fit' | 'sort';
type SetupStep = () => Promise<void>;

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

/** Testing API for the `/api/v1/progress/*` E2E suite. */
export class ProgressE2eTestAPI {
  private readonly setups: SetupStep[] = [];
  private readonly players = new Map<string, Player>();
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private fitLevelId = '';
  private sortLevelId = '';
  private firstSyncResponse: request.Response | undefined;
  private response: request.Response | undefined;
  private listedResponse: request.Response | undefined;
  private concurrentResponses: request.Response[] = [];

  givenAPlayer(alias = 'player'): this {
    this.setups.push(async () => {
      this.players.set(alias, await this.register());
    });
    return this;
  }

  givenPlayerSyncedFitLevel(
    bestScore: number,
    stars: number,
    alias = 'player',
  ): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(alias);
      this.firstSyncResponse = await this.sync(
        player,
        'hexa-fit',
        ProgressPayloadMother.aFitLevelProgress(
          this.fitLevelId,
          bestScore,
          stars,
        ),
      ).expect(200);
    });
    return this;
  }

  givenPlayerSyncedSortLevel(bestScore: number, alias = 'player'): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(alias);
      this.firstSyncResponse = await this.sync(
        player,
        'hexa-sort',
        ProgressPayloadMother.aSortLevelProgress(this.sortLevelId, bestScore),
      ).expect(200);
    });
    return this;
  }

  givenPlayerSyncedEndless(
    gameId: string,
    bestScore: number,
    alias = 'player',
  ): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(alias);
      this.firstSyncResponse = await this.sync(
        player,
        gameId,
        ProgressPayloadMother.anEndlessProgress(gameId, bestScore),
      ).expect(200);
    });
    return this;
  }

  async whenGettingProgressWithoutToken(): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).get('/api/v1/progress');
    return this;
  }

  async whenListingProgressFor(alias = 'player'): Promise<this> {
    await this.prepare();
    this.response = await this.list(this.requirePlayer(alias));
    return this;
  }

  async whenSyncingFitLevel(
    bestScore: number,
    stars: number,
    levelRef: LevelRef = 'fit',
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    const levelId = levelRef === 'fit' ? this.fitLevelId : this.sortLevelId;
    this.response = await this.sync(
      player,
      'hexa-fit',
      ProgressPayloadMother.aFitLevelProgress(levelId, bestScore, stars),
    );
    if (this.response.status === 200) {
      this.listedResponse = await this.list(player);
    }
    return this;
  }

  async whenSyncingSortLevel(
    bestScore: number,
    stars?: number,
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    this.response = await this.sync(
      player,
      'hexa-sort',
      ProgressPayloadMother.aSortLevelProgress(
        this.sortLevelId,
        bestScore,
        stars,
      ),
    );
    return this;
  }

  async whenSyncingPayload(
    pathGameId: string,
    payload: ProgressSyncPayload,
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    this.response = await this.sync(player, pathGameId, payload);
    return this;
  }

  async whenSyncingConcurrentMergeScores(
    scores: readonly number[],
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    this.concurrentResponses = await Promise.all(
      scores.map((bestScore) =>
        this.sync(
          player,
          'hexa-merge',
          ProgressPayloadMother.anEndlessProgress('hexa-merge', bestScore),
        ),
      ),
    );
    this.listedResponse = await this.list(player);
    return this;
  }

  thenItReturnsUnauthorized(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      message: 'invalid or expired token',
    });
    return this;
  }

  thenProgressListIsEmpty(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ progress: [] });
    return this;
  }

  thenMergedFitProgressIsStoredAndListed(
    bestScore: number,
    stars: number,
  ): this {
    const response = this.requireResponse();
    const listed = this.listedResponse;
    if (!listed) {
      throw new Error('Expected follow-up list response');
    }
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      gameId: 'hexa-fit',
      bestScore: 0,
      levels: [{ levelId: this.fitLevelId, bestScore, stars }],
      updatedAt: expect.stringMatching(/Z$/) as string,
    });
    expect((listed.body as { progress: ProgressBody[] }).progress).toEqual([
      response.body,
    ]);
    return this;
  }

  thenRetryReturnedIdenticalSortBodyWithNullStars(bestScore: number): this {
    const second = this.requireResponse();
    const first = this.firstSyncResponse;
    if (!first) {
      throw new Error('Expected an initial sync response');
    }
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect((second.body as ProgressBody).levels).toEqual([
      { levelId: this.sortLevelId, bestScore, stars: null },
    ]);
    return this;
  }

  thenAllConcurrentSyncsSucceededAndKeptBestScore(
    gameId: string,
    expectedBest: number,
  ): this {
    const listed = this.listedResponse;
    if (!listed) {
      throw new Error('Expected follow-up list response');
    }
    expect(
      this.concurrentResponses.every((response) => response.status === 200),
    ).toBe(true);
    expect((listed.body as { progress: ProgressBody[] }).progress).toEqual([
      expect.objectContaining({ gameId, bestScore: expectedBest }),
    ]);
    return this;
  }

  thenItReturnsBadRequestWithMessage(message: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ message });
    return this;
  }

  thenItReturnsBadRequestWithDetail(field: string, issue: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      details: [{ field, issue }],
    });
    return this;
  }

  async close(): Promise<void> {
    if (!this.app || !this.prisma) {
      return;
    }
    const users = { user: { username: { startsWith: PREFIX } } };
    await this.prisma.levelProgress.deleteMany({ where: users });
    await this.prisma.playerProgress.deleteMany({ where: users });
    await this.prisma.level.deleteMany({
      where: { publisher: { username: { startsWith: PREFIX } } },
    });
    await this.prisma.user.deleteMany({
      where: { username: { startsWith: PREFIX } },
    });
    await this.app.close();
    this.app = undefined;
    this.prisma = undefined;
  }

  private async prepare(): Promise<void> {
    this.app = await createTestApp();
    this.prisma = this.app.get(PrismaService);
    const publisher = await this.register();
    this.fitLevelId = await this.publishLevel('hexa_fit', publisher.id);
    this.sortLevelId = await this.publishLevel('hexa_sort', publisher.id);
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

  private requirePrisma(): PrismaService {
    if (!this.prisma) {
      throw new Error('The test app did not start');
    }
    return this.prisma;
  }

  private async register(): Promise<Player> {
    const response = await request(this.server())
      .post('/api/v1/auth/register')
      .send({ username: uniqueName(), password: PASSWORD })
      .expect(201);
    const body = response.body as { accessToken: string; user: { id: string } };
    return { id: body.user.id, token: body.accessToken };
  }

  private async publishLevel(
    gameId: 'hexa_fit' | 'hexa_sort',
    publishedBy: string,
  ): Promise<string> {
    const level = await this.requirePrisma().level.create({
      data: {
        gameId,
        order: randomInt(1_000_000, 1_001_000_000),
        schemaVersion: 1,
        spec: {},
        publishedBy,
      },
    });
    return level.id;
  }

  private sync(player: Player, gameId: string, body: object): request.Test {
    return request(this.server())
      .put(`/api/v1/progress/${gameId}`)
      .set('Authorization', `Bearer ${player.token}`)
      .send(body);
  }

  private list(player: Player): request.Test {
    return request(this.server())
      .get('/api/v1/progress')
      .set('Authorization', `Bearer ${player.token}`);
  }

  private requirePlayer(alias: string): Player {
    const player = this.players.get(alias);
    if (!player) {
      throw new Error(`No player registered under alias "${alias}"`);
    }
    return player;
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
