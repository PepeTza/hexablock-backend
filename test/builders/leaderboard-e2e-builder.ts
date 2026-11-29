import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { toGameIdColumn } from '../../src/adapters/persistence/game-id-column';
import type { GameId } from '../../src/domain/game/game-id';
import { PrismaService } from '../../src/frameworks/prisma/prisma.service';

// Every user this Testing API creates starts with this prefix, so it can
// delete them, and their scores and levels, when the test ends.
const PREFIX = 'e2e_lb_';
const PASSWORD = 's3cretPass';

/**
 * A score above any real one. Global tables are shared with the rest of the
 * database, so their tests add it to every score: their players always land
 * in the top 50, whatever else the database holds. Two levels of it still
 * fit in the `int` column of each row (the sum is a `bigint`).
 */
export const TOP_SCORE = 1_000_000_000;

export interface LeaderboardPlayer {
  readonly id: string;
  readonly username: string;
}

/** A player who can call the API. */
export interface LeaderboardViewer extends LeaderboardPlayer {
  readonly token: string;
}

export interface LeaderboardEntryBody {
  readonly rank: number;
  readonly username: string;
  readonly score: number;
  readonly achievedAt: string;
}

export interface LeaderboardBody {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly entries: LeaderboardEntryBody[];
  readonly me: { rank: number; score: number } | null;
  readonly generatedAt: string;
}

/** A unique username for each player, within the 20-character limit. */
function uniqueName(): string {
  return `${PREFIX}${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Testing API (Builder, Clean Architecture Ch. 28) for the leaderboard e2e
 * tests: sets up players, levels and best scores in ubiquitous language,
 * hiding the Prisma inserts, and removes all of it in `cleanUp()`.
 */
export class LeaderboardWorld {
  private readonly prisma: PrismaService;

  constructor(private readonly app: NestExpressApplication) {
    this.prisma = app.get(PrismaService);
  }

  /** A registered player, with a session to call the API. */
  async givenViewer(): Promise<LeaderboardViewer> {
    const response = await request(this.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: uniqueName(), password: PASSWORD })
      .expect(201);
    const body = response.body as {
      accessToken: string;
      user: { id: string; username: string };
    };
    return { ...body.user, token: body.accessToken };
  }

  /** A player who only appears in the rankings (no session needed). */
  async givenPlayer(): Promise<LeaderboardPlayer> {
    const user = await this.prisma.user.create({
      data: { username: uniqueName(), passwordHash: 'not-a-real-hash' },
    });
    return { id: user.id, username: user.username };
  }

  /** A published level of this test only, so its table holds only its players. */
  async givenLevel(gameId: GameId): Promise<string> {
    const publisher = await this.givenPlayer();
    const level = await this.prisma.level.create({
      data: {
        gameId: toGameIdColumn(gameId),
        // Far from any real level, and unique per test run.
        order: 1_000_000 + Math.floor(Math.random() * 1_000_000_000),
        schemaVersion: 1,
        spec: {},
        publishedBy: publisher.id,
      },
    });
    return level.id;
  }

  /** The player's best score in a table, as `POST /scores` would keep it. */
  async givenBestScore(
    player: LeaderboardPlayer,
    gameId: GameId,
    score: number,
    achievedAt: string,
    levelId: string | null = null,
  ): Promise<void> {
    await this.prisma.leaderboardEntry.create({
      data: {
        userId: player.id,
        gameId: toGameIdColumn(gameId),
        levelId,
        bestScore: score,
        achievedAt: new Date(achievedAt),
      },
    });
  }

  whenViewing(
    viewer: LeaderboardViewer,
    gameId: string,
    levelId?: string,
  ): request.Test {
    const query = levelId === undefined ? '' : `?levelId=${levelId}`;
    return request(this.app.getHttpServer())
      .get(`/api/v1/leaderboard/${gameId}${query}`)
      .set('Authorization', `Bearer ${viewer.token}`);
  }

  /** A request with no session at all. */
  whenViewingWithoutSession(gameId: string): request.Test {
    return request(this.app.getHttpServer()).get(
      `/api/v1/leaderboard/${gameId}`,
    );
  }

  /**
   * The rows of the players this test created. Global tables are shared with
   * the rest of the database, so tests compare only their own rows.
   */
  ownEntries(body: LeaderboardBody): LeaderboardEntryBody[] {
    return body.entries.filter((entry) => entry.username.startsWith(PREFIX));
  }

  async cleanUp(): Promise<void> {
    const ours = { user: { username: { startsWith: PREFIX } } };
    await this.prisma.leaderboardEntry.deleteMany({ where: ours });
    await this.prisma.level.deleteMany({
      where: { publisher: { username: { startsWith: PREFIX } } },
    });
    await this.prisma.user.deleteMany({
      where: { username: { startsWith: PREFIX } },
    });
  }
}
