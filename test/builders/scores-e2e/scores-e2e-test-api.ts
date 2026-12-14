import { randomBytes, randomInt } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import type {
  LeaderboardEntry as LeaderboardEntryRow,
  ScoreSubmission as ScoreSubmissionRow,
} from '@prisma/client';
import request from 'supertest';

import { SCORE_RATE_LIMIT } from '../../../src/adapters/http/scores/score-rate-limit';
import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';
import {
  ScoreSubmissionPayloadMother,
  type ScoreSubmissionPayload,
} from './score-submission-payload-mother';

const PREFIX = 'e2e_score_';
const PASSWORD = 's3cretPass';

interface Player {
  readonly id: string;
  readonly token: string;
}

type SetupStep = () => Promise<void>;

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

/** Testing API for the `/api/v1/scores` E2E suite. */
export class ScoresE2eTestAPI {
  private readonly setups: SetupStep[] = [];
  private readonly players = new Map<string, Player>();
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private sortLevelId = '';
  private savedPayload: ScoreSubmissionPayload | undefined;
  private firstResponse: request.Response | undefined;
  private response: request.Response | undefined;
  private followUpResponse: request.Response | undefined;
  private concurrentResponses: request.Response[] = [];
  private storedSubmissions: ScoreSubmissionRow[] = [];
  private storedEntries: LeaderboardEntryRow[] = [];

  givenAPlayer(alias = 'player'): this {
    this.setups.push(async () => {
      this.players.set(alias, await this.register());
    });
    return this;
  }

  givenPlayerSubmittedSortScore(
    score: number,
    overrides: ScoreSubmissionPayload = {},
    alias = 'player',
    rememberForRetry = false,
  ): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(alias);
      const payload = ScoreSubmissionPayloadMother.aSortScore(
        this.sortLevelId,
        score,
        overrides,
      );
      const res = await this.submit(player, payload).expect(201);
      if (rememberForRetry) {
        this.savedPayload = payload;
        this.firstResponse = res;
      }
    });
    return this;
  }

  givenPlayerExhaustedTheScoreRateLimit(
    alias = 'player',
    alsoTrigger429 = false,
  ): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(alias);
      for (let sent = 0; sent < SCORE_RATE_LIMIT.limit; sent += 1) {
        await this.submit(
          player,
          ScoreSubmissionPayloadMother.aSortScore(this.sortLevelId, sent),
        ).expect(201);
      }
      if (alsoTrigger429) {
        await this.submit(
          player,
          ScoreSubmissionPayloadMother.aSortScore(
            this.sortLevelId,
            SCORE_RATE_LIMIT.limit,
          ),
        ).expect(429);
      }
    });
    return this;
  }

  async whenSubmittingWithoutToken(score: number): Promise<this> {
    await this.prepare();
    this.response = await request(this.server())
      .post('/api/v1/scores')
      .send(ScoreSubmissionPayloadMother.aSortScore(this.sortLevelId, score));
    return this;
  }

  async whenSubmittingSortScore(
    score: number,
    overrides: ScoreSubmissionPayload = {},
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    this.response = await this.submit(
      player,
      ScoreSubmissionPayloadMother.aSortScore(
        this.sortLevelId,
        score,
        overrides,
      ),
    );
    await this.capturePlayerRows(player.id);
    return this;
  }

  async whenSubmittingWithFutureFinishedAt(
    score: number,
    alias = 'player',
  ): Promise<this> {
    return this.whenSubmittingSortScore(
      score,
      { finishedAt: ScoreSubmissionPayloadMother.tomorrowIso() },
      alias,
    );
  }

  async whenResendingTheRememberedSession(alias = 'player'): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    if (!this.savedPayload) {
      throw new Error('No remembered score payload to resend');
    }
    this.response = await this.submit(player, this.savedPayload);
    await this.capturePlayerRows(player.id);
    return this;
  }

  async whenSecondPlayerBeatsFirstAndFirstSubmitsLower(
    secondAlias: string,
    secondScore: number,
    firstAlias: string,
    lowerScore: number,
  ): Promise<this> {
    await this.prepare();
    this.response = await this.submit(
      this.requirePlayer(secondAlias),
      ScoreSubmissionPayloadMother.aSortScore(this.sortLevelId, secondScore),
    );
    this.followUpResponse = await this.submit(
      this.requirePlayer(firstAlias),
      ScoreSubmissionPayloadMother.aSortScore(this.sortLevelId, lowerScore),
    );
    return this;
  }

  async whenSubmittingConcurrentSortScores(
    scores: readonly number[],
    alias = 'player',
  ): Promise<this> {
    await this.prepare();
    const player = this.requirePlayer(alias);
    this.concurrentResponses = await Promise.all(
      scores.map((score) =>
        this.submit(
          player,
          ScoreSubmissionPayloadMother.aSortScore(this.sortLevelId, score),
        ),
      ),
    );
    await this.capturePlayerRows(player.id);
    return this;
  }

  async whenSubmittingOneMoreScoreOverTheLimit(
    alias = 'player',
  ): Promise<this> {
    return this.whenSubmittingSortScore(SCORE_RATE_LIMIT.limit, {}, alias);
  }

  // --- THEN ---

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenTheScoreWasAccepted(expected: {
    personalBest: boolean;
    rank: number;
  }): this {
    const response = this.requireResponse();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      accepted: true,
      personalBest: expected.personalBest,
      rank: expected.rank,
    });
    return this;
  }

  thenRetryReturnedIdenticalBodyAndKeptOneSubmission(): this {
    const retry = this.requireResponse();
    if (!this.firstResponse) {
      throw new Error('Expected initial response for retry comparison');
    }
    expect(retry.status).toBe(200);
    expect(retry.body).toEqual(this.firstResponse.body);
    expect(this.storedSubmissions).toHaveLength(1);
    return this;
  }

  thenRetryReportedAcceptedWithoutPersonalBest(): this {
    const retry = this.requireResponse();
    expect(retry.status).toBe(200);
    expect(retry.body).toMatchObject({ accepted: true, personalBest: false });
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

  thenItReturnsBadRequestWithMessage(message: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ message });
    return this;
  }

  thenTheImplausibleScoreWasRejectedAndNotRanked(rejectReason: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ message: 'implausible score' });
    expect(this.storedSubmissions).toEqual([
      expect.objectContaining({
        status: 'rejected',
        rejectReason,
      }),
    ]);
    expect(this.storedEntries).toHaveLength(0);
    return this;
  }

  thenThePlayerHasNoLeaderboardEntries(): this {
    expect(this.storedEntries).toHaveLength(0);
    return this;
  }

  thenSecondPlayerTookRankOneAndFirstDroppedToRankTwo(): this {
    expect(this.requireResponse().body).toMatchObject({
      personalBest: true,
      rank: 1,
    });
    if (!this.followUpResponse) {
      throw new Error('Expected follow-up response from first player');
    }
    expect(this.followUpResponse.body).toMatchObject({
      personalBest: false,
      rank: 2,
    });
    return this;
  }

  thenTheStoredAchievedAtIs(isoTimestamp: string): this {
    expect(this.storedEntries[0]?.achievedAt).toEqual(new Date(isoTimestamp));
    return this;
  }

  thenTieBrokeToRankOneWithoutPersonalBestAt(isoTimestamp: string): this {
    expect(this.requireResponse().body).toMatchObject({
      personalBest: false,
      rank: 1,
    });
    expect(this.storedEntries[0]?.achievedAt).toEqual(new Date(isoTimestamp));
    return this;
  }

  thenAllConcurrentSubmissionsSucceededWithSingleBestScore(
    expectedBest: number,
  ): this {
    expect(
      this.concurrentResponses.every((response) => response.status === 201),
    ).toBe(true);
    expect(this.storedEntries.map((entry) => entry.bestScore)).toEqual([
      expectedBest,
    ]);
    return this;
  }

  thenItReturnsRateLimitedContractResponse(): this {
    const response = this.requireResponse();
    expect(response.status).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.body).toEqual({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'too many requests',
      requestId: response.headers['x-request-id'],
    });
    return this;
  }

  async close(): Promise<void> {
    if (!this.app || !this.prisma) {
      return;
    }
    const users = { user: { username: { startsWith: PREFIX } } };
    await this.prisma.scoreSubmission.deleteMany({ where: users });
    await this.prisma.leaderboardEntry.deleteMany({ where: users });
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
    this.sortLevelId = await this.publishSortLevel(publisher.id);
    for (const setup of this.setups) {
      await setup();
    }
  }

  private async capturePlayerRows(userId: string): Promise<void> {
    const prisma = this.requirePrisma();
    this.storedSubmissions = await prisma.scoreSubmission.findMany({
      where: { userId },
    });
    this.storedEntries = await prisma.leaderboardEntry.findMany({
      where: { userId },
    });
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

  private async publishSortLevel(publishedBy: string): Promise<string> {
    const level = await this.requirePrisma().level.create({
      data: {
        gameId: 'hexa_sort',
        order: randomInt(1_000_000, 1_001_000_000),
        schemaVersion: 1,
        spec: {},
        publishedBy,
      },
    });
    return level.id;
  }

  private submit(player: Player, body: object): request.Test {
    return request(this.server())
      .post('/api/v1/scores')
      .set('Authorization', `Bearer ${player.token}`)
      .send(body);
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
