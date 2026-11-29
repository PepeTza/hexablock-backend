import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import {
  type LeaderboardBody,
  type LeaderboardEntryBody,
  LeaderboardWorld,
  TOP_SCORE,
} from './builders/leaderboard-e2e-builder';
import { createTestApp } from './create-test-app';

const MONDAY = '2026-11-23T12:00:00.000Z';
const TUESDAY = '2026-11-24T12:00:00.000Z';
const WEDNESDAY = '2026-11-25T12:00:00.000Z';
const UNKNOWN_LEVEL = '6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80';

/** The row of `username`; fails the test when the player is not ranked. */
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

describe('Leaderboard (e2e)', () => {
  let app: NestExpressApplication | undefined;
  let world: LeaderboardWorld;

  beforeEach(async () => {
    app = await createTestApp();
    world = new LeaderboardWorld(app);
  });

  afterEach(async () => {
    // If the app failed to start, let that error show instead of a new one.
    if (!app) {
      return;
    }
    await world.cleanUp();
    await app.close();
    app = undefined;
  });

  function bodyOf(response: request.Response): LeaderboardBody {
    return response.body as LeaderboardBody;
  }

  it('should_return_401_when_the_token_is_missing', async () => {
    // Act
    const response = await world.whenViewingWithoutSession('hexa-lines');

    // Assert
    expect(response.status).toBe(401);
  });

  it('should_rank_by_best_score_when_the_game_has_no_levels', async () => {
    // Arrange
    const viewer = await world.givenViewer();
    const ana = await world.givenPlayer();
    await world.givenBestScore(ana, 'hexa-lines', TOP_SCORE + 900, MONDAY);
    await world.givenBestScore(viewer, 'hexa-lines', TOP_SCORE + 700, MONDAY);

    // Act
    const response = await world.whenViewing(viewer, 'hexa-lines');

    // Assert
    expect(response.status).toBe(200);
    const body = bodyOf(response);
    const own = world.ownEntries(body);
    expect(own.map((entry) => [entry.username, entry.score])).toEqual([
      [ana.username, TOP_SCORE + 900],
      [viewer.username, TOP_SCORE + 700],
    ]);
    const viewerRank = rowOf(own, viewer.username).rank;
    expect(rowOf(own, ana.username).rank).toBeLessThan(viewerRank);
    expect(body.me).toEqual({ rank: viewerRank, score: TOP_SCORE + 700 });
    expect(body).toMatchObject({ gameId: 'hexa-lines', levelId: null });
    expect(typeof body.generatedAt).toBe('string');
  });

  it('should_rank_the_earliest_first_when_two_scores_tie', async () => {
    // Arrange: the same score, Beto reached it a day earlier (RN-43).
    const viewer = await world.givenViewer();
    const ana = await world.givenPlayer();
    const beto = await world.givenPlayer();
    await world.givenBestScore(ana, 'hexa-merge', TOP_SCORE + 500, TUESDAY);
    await world.givenBestScore(beto, 'hexa-merge', TOP_SCORE + 500, MONDAY);

    // Act
    const response = await world.whenViewing(viewer, 'hexa-merge');

    // Assert
    const own = world.ownEntries(bodyOf(response));
    expect(own.map((entry) => entry.username)).toEqual([
      beto.username,
      ana.username,
    ]);
    expect(rowOf(own, beto.username).rank).toBeLessThan(
      rowOf(own, ana.username).rank,
    );
    expect(rowOf(own, ana.username).achievedAt).toBe(TUESDAY);
  });

  it('should_share_the_rank_when_score_and_time_tie', async () => {
    // Arrange
    const viewer = await world.givenViewer();
    const level = await world.givenLevel('hexa-sort');
    const ana = await world.givenPlayer();
    const beto = await world.givenPlayer();
    await world.givenBestScore(ana, 'hexa-sort', 800, MONDAY, level);
    await world.givenBestScore(beto, 'hexa-sort', 800, MONDAY, level);
    await world.givenBestScore(viewer, 'hexa-sort', 300, MONDAY, level);

    // Act
    const response = await world.whenViewing(viewer, 'hexa-sort', level);

    // Assert
    const body = bodyOf(response);
    expect(body.entries.map((entry) => entry.rank)).toEqual([1, 1, 3]);
    expect(body.me).toEqual({ rank: 3, score: 300 });
  });

  it('should_rank_by_level_score_when_a_level_id_is_given', async () => {
    // Arrange: Ana leads this level, though Beto is better on another.
    const viewer = await world.givenViewer();
    const level = await world.givenLevel('hexa-fit');
    const other = await world.givenLevel('hexa-fit');
    const ana = await world.givenPlayer();
    const beto = await world.givenPlayer();
    await world.givenBestScore(ana, 'hexa-fit', 600, MONDAY, level);
    await world.givenBestScore(beto, 'hexa-fit', 400, MONDAY, level);
    await world.givenBestScore(beto, 'hexa-fit', 1000, MONDAY, other);

    // Act
    const response = await world.whenViewing(viewer, 'hexa-fit', level);

    // Assert
    expect(response.status).toBe(200);
    expect(bodyOf(response)).toEqual({
      gameId: 'hexa-fit',
      levelId: level,
      entries: [
        { rank: 1, username: ana.username, score: 600, achievedAt: MONDAY },
        { rank: 2, username: beto.username, score: 400, achievedAt: MONDAY },
      ],
      me: null,
      generatedAt: expect.any(String) as unknown,
    });
  });

  it('should_rank_by_the_sum_of_levels_when_a_level_game_has_no_level_id', async () => {
    // Arrange: Ana plays two levels, Beto only one but scores higher on it.
    const viewer = await world.givenViewer();
    const first = await world.givenLevel('hexa-sort');
    const second = await world.givenLevel('hexa-sort');
    const ana = await world.givenPlayer();
    const beto = await world.givenPlayer();
    await world.givenBestScore(
      ana,
      'hexa-sort',
      TOP_SCORE + 300,
      MONDAY,
      first,
    );
    await world.givenBestScore(
      ana,
      'hexa-sort',
      TOP_SCORE + 400,
      TUESDAY,
      second,
    );
    await world.givenBestScore(
      beto,
      'hexa-sort',
      TOP_SCORE + 500,
      MONDAY,
      first,
    );

    // Act
    const response = await world.whenViewing(viewer, 'hexa-sort');

    // Assert: Ana adds two levels (latest on Tuesday), Beto one (RN-34).
    const own = world.ownEntries(bodyOf(response));
    expect(
      own.map((entry) => [entry.username, entry.score, entry.achievedAt]),
    ).toEqual([
      [ana.username, 2 * TOP_SCORE + 700, TUESDAY],
      [beto.username, TOP_SCORE + 500, MONDAY],
    ]);
  });

  it('should_break_a_sum_tie_by_the_latest_level_achieved_first', async () => {
    // Arrange: both add up to the same total; Ana finished her last level on
    // Tuesday, Beto (who looks at the table) on Wednesday, though he started
    // first.
    const beto = await world.givenViewer();
    const first = await world.givenLevel('hexa-sort');
    const second = await world.givenLevel('hexa-sort');
    const ana = await world.givenPlayer();
    await world.givenBestScore(
      ana,
      'hexa-sort',
      TOP_SCORE + 250,
      TUESDAY,
      first,
    );
    await world.givenBestScore(
      ana,
      'hexa-sort',
      TOP_SCORE + 250,
      TUESDAY,
      second,
    );
    await world.givenBestScore(
      beto,
      'hexa-sort',
      TOP_SCORE + 200,
      MONDAY,
      first,
    );
    await world.givenBestScore(
      beto,
      'hexa-sort',
      TOP_SCORE + 300,
      WEDNESDAY,
      second,
    );

    // Act
    const response = await world.whenViewing(beto, 'hexa-sort');

    // Assert: Ana reached the total first, so she goes first, Beto right after.
    const body = bodyOf(response);
    const own = world.ownEntries(body);
    expect(own.map((entry) => entry.username)).toEqual([
      ana.username,
      beto.username,
    ]);
    const anaRank = rowOf(own, ana.username).rank;
    expect(rowOf(own, beto.username).rank).toBe(anaRank + 1);
    expect(body.me).toEqual({
      rank: anaRank + 1,
      score: 2 * TOP_SCORE + 500,
    });
  });

  it('should_return_me_null_when_the_player_has_no_score', async () => {
    // Arrange
    const viewer = await world.givenViewer();
    const level = await world.givenLevel('hexa-sort');
    await world.givenBestScore(
      await world.givenPlayer(),
      'hexa-sort',
      100,
      MONDAY,
      level,
    );

    // Act
    const response = await world.whenViewing(viewer, 'hexa-sort', level);

    // Assert
    expect(bodyOf(response).me).toBeNull();
  });

  it('should_return_at_most_50_entries', async () => {
    // Arrange: 51 players on a level of this test.
    const viewer = await world.givenViewer();
    const level = await world.givenLevel('hexa-sort');
    for (let score = 1; score <= 51; score += 1) {
      const player = await world.givenPlayer();
      await world.givenBestScore(player, 'hexa-sort', score, MONDAY, level);
    }

    // Act
    const response = await world.whenViewing(viewer, 'hexa-sort', level);

    // Assert: the top 50 (D-12), so the lowest score is left out.
    const { entries } = bodyOf(response);
    expect(entries).toHaveLength(50);
    expect(entries[0]).toMatchObject({ rank: 1, score: 51 });
    expect(entries[49]).toMatchObject({ rank: 50, score: 2 });
  });

  it('should_return_400_when_a_level_id_is_sent_for_hexa_lines', async () => {
    // Arrange
    const viewer = await world.givenViewer();
    const level = await world.givenLevel('hexa-sort');

    // Act
    const response = await world.whenViewing(viewer, 'hexa-lines', level);

    // Assert
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      message: 'levelId is not allowed for this game',
    });
  });

  it('should_return_400_when_the_level_id_is_not_a_uuid', async () => {
    // Arrange
    const viewer = await world.givenViewer();

    // Act
    const response = await world.whenViewing(viewer, 'hexa-sort', 'level-1');

    // Assert
    expect(response.status).toBe(400);
  });

  it('should_return_404_when_the_level_id_is_unknown', async () => {
    // Arrange
    const viewer = await world.givenViewer();

    // Act
    const response = await world.whenViewing(
      viewer,
      'hexa-sort',
      UNKNOWN_LEVEL,
    );

    // Assert
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      message: 'unknown levelId for this game',
    });
  });
});
