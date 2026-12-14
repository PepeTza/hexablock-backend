import { randomBytes, randomInt } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { toGameIdColumn } from '../../../src/adapters/persistence/game-id-column';
import type { GameId } from '../../../src/domain/game/game-id';
import { PrismaService } from '../../../src/frameworks/prisma/prisma.service';
import { createTestApp } from '../../create-test-app';

const PREFIX = 'e2e_lb_';
const PASSWORD = 's3cretPass';

/**
 * A score above any real one. Global tables are shared with the rest of the
 * database, so their tests add it to every score: their players always land
 * in the top 50, whatever else the database holds. Two levels of it still
 * fit in the `int` column of each row (the sum is a `bigint`).
 */
export const TOP_SCORE = 1_000_000_000;

export const LEADERBOARD_MONDAY = '2026-11-23T12:00:00.000Z';
export const LEADERBOARD_TUESDAY = '2026-11-24T12:00:00.000Z';
export const LEADERBOARD_WEDNESDAY = '2026-11-25T12:00:00.000Z';
export const UNKNOWN_LEADERBOARD_LEVEL = '6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80';

interface LeaderboardPlayer {
  readonly id: string;
  readonly username: string;
}

interface LeaderboardViewer extends LeaderboardPlayer {
  readonly token: string;
}

interface LeaderboardEntryBody {
  readonly rank: number;
  readonly username: string;
  readonly score: number;
  readonly achievedAt: string;
}

interface LeaderboardBody {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly entries: LeaderboardEntryBody[];
  readonly me: { rank: number; score: number } | null;
  readonly generatedAt: string;
}

type SetupStep = () => Promise<void>;

function uniqueName(): string {
  return `${PREFIX}${randomBytes(4).toString('hex')}`;
}

function rowOf(
  entries: readonly LeaderboardEntryBody[],
  username: string,
): LeaderboardEntryBody {
  const row = entries.find((entry) => entry.username === username);
  if (row === undefined) {
    throw new Error(`${username} is not in the leaderboard`);
  }
  return row;
}

/**
 * Testing API for the `/api/v1/leaderboard/*` E2E suite. `given...` only
 * records players, levels and scores by alias; `when...` boots the API,
 * inserts the fixtures into Prisma and calls the endpoint; `then...` runs
 * synchronous assertions; `close()` deletes every prefixed row and closes
 * the NestJS app.
 */
export class LeaderboardE2eTestAPI {
  private readonly setups: SetupStep[] = [];
  private readonly players = new Map<string, LeaderboardPlayer>();
  private readonly levels = new Map<string, string>();
  private viewer: LeaderboardViewer | undefined;
  private app: NestExpressApplication | undefined;
  private prisma: PrismaService | undefined;
  private response: request.Response | undefined;

  givenAViewer(alias = 'viewer'): this {
    this.setups.push(async () => {
      const registered = await this.registerViewer();
      this.viewer = registered;
      this.players.set(alias, registered);
    });
    return this;
  }

  givenAPlayer(alias: string): this {
    this.setups.push(async () => {
      this.players.set(alias, await this.createPlayer());
    });
    return this;
  }

  givenALevel(alias: string, gameId: GameId): this {
    this.setups.push(async () => {
      this.levels.set(alias, await this.createLevel(gameId));
    });
    return this;
  }

  givenBestScore(
    playerAlias: string,
    gameId: GameId,
    score: number,
    achievedAt: string,
    levelAlias?: string,
  ): this {
    this.setups.push(async () => {
      const player = this.requirePlayer(playerAlias);
      const levelId =
        levelAlias === undefined ? null : this.requireLevel(levelAlias);
      await this.requirePrisma().leaderboardEntry.create({
        data: {
          userId: player.id,
          gameId: toGameIdColumn(gameId),
          levelId,
          bestScore: score,
          achievedAt: new Date(achievedAt),
        },
      });
    });
    return this;
  }

  givenSequentialScoresOnLevel(
    gameId: GameId,
    levelAlias: string,
    count: number,
    achievedAt: string,
  ): this {
    this.setups.push(async () => {
      const levelId = this.requireLevel(levelAlias);
      const prisma = this.requirePrisma();
      for (let score = 1; score <= count; score += 1) {
        const player = await this.createPlayer();
        await prisma.leaderboardEntry.create({
          data: {
            userId: player.id,
            gameId: toGameIdColumn(gameId),
            levelId,
            bestScore: score,
            achievedAt: new Date(achievedAt),
          },
        });
      }
    });
    return this;
  }

  async whenViewingWithoutSession(gameId: string): Promise<this> {
    await this.prepare();
    this.response = await request(this.server()).get(
      `/api/v1/leaderboard/${gameId}`,
    );
    return this;
  }

  async whenViewing(gameId: string, levelAlias?: string): Promise<this> {
    await this.prepare();
    const levelId =
      levelAlias === undefined ? undefined : this.requireLevel(levelAlias);
    this.response = await this.requestLeaderboard(gameId, levelId);
    return this;
  }

  async whenViewingRawLevelId(gameId: string, levelId: string): Promise<this> {
    await this.prepare();
    this.response = await this.requestLeaderboard(gameId, levelId);
    return this;
  }

  // --- THEN ---

  thenTheStatusIs(status: number): this {
    expect(this.requireResponse().status).toBe(status);
    return this;
  }

  thenItReturnsError(status: number, message: string): this {
    const response = this.requireResponse();
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ message });
    return this;
  }

  thenEndlessBoardRanksLeaderAheadOfViewer(
    gameId: GameId,
    leaderAlias: string,
    leaderScore: number,
    viewerAlias: string,
    viewerScore: number,
  ): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    const body = this.body();
    const own = this.ownEntries(body);
    const leader = this.requirePlayer(leaderAlias);
    const viewer = this.requirePlayer(viewerAlias);
    expect(own.map((entry) => [entry.username, entry.score])).toEqual([
      [leader.username, leaderScore],
      [viewer.username, viewerScore],
    ]);
    const viewerRank = rowOf(own, viewer.username).rank;
    expect(rowOf(own, leader.username).rank).toBeLessThan(viewerRank);
    expect(body.me).toEqual({ rank: viewerRank, score: viewerScore });
    expect(body).toMatchObject({ gameId, levelId: null });
    expect(typeof body.generatedAt).toBe('string');
    return this;
  }

  thenTieBrokeInOrderWithSecondAchievedAt(
    firstAlias: string,
    secondAlias: string,
    secondAchievedAt: string,
  ): this {
    const own = this.ownEntries(this.body());
    const first = this.requirePlayer(firstAlias);
    const second = this.requirePlayer(secondAlias);
    expect(own.map((entry) => entry.username)).toEqual([
      first.username,
      second.username,
    ]);
    expect(rowOf(own, first.username).rank).toBeLessThan(
      rowOf(own, second.username).rank,
    );
    expect(rowOf(own, second.username).achievedAt).toBe(secondAchievedAt);
    return this;
  }

  thenEntriesShareRanksAndViewerIs(
    expectedRanks: readonly number[],
    expectedMe: { rank: number; score: number },
  ): this {
    const body = this.body();
    expect(body.entries.map((entry) => entry.rank)).toEqual(expectedRanks);
    expect(body.me).toEqual(expectedMe);
    return this;
  }

  thenLevelLeaderboardMatchesExactEntries(
    gameId: GameId,
    levelAlias: string,
    expectedEntries: readonly {
      rank: number;
      playerAlias: string;
      score: number;
      achievedAt: string;
    }[],
  ): this {
    const response = this.requireResponse();
    expect(response.status).toBe(200);
    expect(this.body()).toEqual({
      gameId,
      levelId: this.requireLevel(levelAlias),
      entries: expectedEntries.map((entry) => ({
        rank: entry.rank,
        username: this.requirePlayer(entry.playerAlias).username,
        score: entry.score,
        achievedAt: entry.achievedAt,
      })),
      me: null,
      generatedAt: expect.any(String) as unknown,
    });
    return this;
  }

  thenGlobalSumBoardListsOwnPlayers(
    expected: readonly [string, number, string][],
  ): this {
    const own = this.ownEntries(this.body());
    expect(
      own.map((entry) => [entry.username, entry.score, entry.achievedAt]),
    ).toEqual(
      expected.map(([alias, score, achievedAt]) => [
        this.requirePlayer(alias).username,
        score,
        achievedAt,
      ]),
    );
    return this;
  }

  thenSumTieRankedLeaderDirectlyAheadOfViewer(
    leaderAlias: string,
    viewerAlias: string,
    tiedTotal: number,
  ): this {
    const body = this.body();
    const own = this.ownEntries(body);
    const leader = this.requirePlayer(leaderAlias);
    const viewer = this.requirePlayer(viewerAlias);
    expect(own.map((entry) => entry.username)).toEqual([
      leader.username,
      viewer.username,
    ]);
    const leaderRank = rowOf(own, leader.username).rank;
    expect(rowOf(own, viewer.username).rank).toBe(leaderRank + 1);
    expect(body.me).toEqual({ rank: leaderRank + 1, score: tiedTotal });
    return this;
  }

  thenMeIsNull(): this {
    expect(this.body().me).toBeNull();
    return this;
  }

  thenTopFiftyEntriesAreReturnedFromHighestToSecondLowest(
    highestScore: number,
    fiftiethScore: number,
  ): this {
    const { entries } = this.body();
    expect(entries).toHaveLength(50);
    expect(entries[0]).toMatchObject({ rank: 1, score: highestScore });
    expect(entries[49]).toMatchObject({ rank: 50, score: fiftiethScore });
    return this;
  }

  async close(): Promise<void> {
    if (!this.app || !this.prisma) {
      return;
    }
    const ours = { user: { username: { startsWith: PREFIX } } };
    await this.prisma.leaderboardEntry.deleteMany({ where: ours });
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

  private async registerViewer(): Promise<LeaderboardViewer> {
    const response = await request(this.server())
      .post('/api/v1/auth/register')
      .send({ username: uniqueName(), password: PASSWORD })
      .expect(201);
    const body = response.body as {
      accessToken: string;
      user: { id: string; username: string };
    };
    return { ...body.user, token: body.accessToken };
  }

  private async createPlayer(): Promise<LeaderboardPlayer> {
    const user = await this.requirePrisma().user.create({
      data: { username: uniqueName(), passwordHash: 'not-a-real-hash' },
    });
    return { id: user.id, username: user.username };
  }

  private async createLevel(gameId: GameId): Promise<string> {
    const publisher = await this.createPlayer();
    const level = await this.requirePrisma().level.create({
      data: {
        gameId: toGameIdColumn(gameId),
        order: randomInt(1_000_000, 1_001_000_000),
        schemaVersion: 1,
        spec: {},
        publishedBy: publisher.id,
      },
    });
    return level.id;
  }

  private requestLeaderboard(gameId: string, levelId?: string): request.Test {
    if (!this.viewer) {
      throw new Error('Call givenAViewer() before whenViewing()');
    }
    const query = levelId === undefined ? '' : `?levelId=${levelId}`;
    return request(this.server())
      .get(`/api/v1/leaderboard/${gameId}${query}`)
      .set('Authorization', `Bearer ${this.viewer.token}`);
  }

  private ownEntries(body: LeaderboardBody): LeaderboardEntryBody[] {
    return body.entries.filter((entry) => entry.username.startsWith(PREFIX));
  }

  private body(): LeaderboardBody {
    return this.requireResponse().body as LeaderboardBody;
  }

  private requirePlayer(alias: string): LeaderboardPlayer {
    const player = this.players.get(alias);
    if (!player) {
      throw new Error(`No player registered under alias "${alias}"`);
    }
    return player;
  }

  private requireLevel(alias: string): string {
    const levelId = this.levels.get(alias);
    if (!levelId) {
      throw new Error(`No level created under alias "${alias}"`);
    }
    return levelId;
  }

  private requireResponse(): request.Response {
    if (!this.response) {
      throw new Error('Call a when...() step before asserting');
    }
    return this.response;
  }
}
