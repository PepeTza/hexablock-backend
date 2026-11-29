import { UNKNOWN_LEVEL_MESSAGE } from '../../../src/application/errors/progress-messages';
import { LEVEL_ID_NOT_ALLOWED_MESSAGE } from '../../../src/application/errors/seed-messages';
import { LEADERBOARD_SIZE } from '../../../src/domain/leaderboard/leaderboard-table';
import { LeaderboardEntryMother } from '../../builders/leaderboard-entry-mother';
import {
  LeaderboardTestBuilder,
  VIEWER_ID,
} from '../../builders/leaderboard-test-builder';
import { FIXED_NOW } from '../../builders/port-fakes';

const SORT_LEVEL = '6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80';

describe('GetLeaderboardUseCase', () => {
  it('should_return_the_top_and_my_position_when_i_have_a_score', async () => {
    // Arrange
    const ana = LeaderboardEntryMother.ranked(1, 'ana', 900);
    const beto = LeaderboardEntryMother.ranked(2, 'beto', 700);
    const leaderboard = new LeaderboardTestBuilder()
      .givenTop([ana, beto])
      .givenMyPosition(LeaderboardEntryMother.myPosition(17, 120))
      .build();

    // Act
    const view = await leaderboard.whenViewing('hexa-lines');

    // Assert
    expect(view).toEqual({
      gameId: 'hexa-lines',
      levelId: null,
      entries: [ana, beto],
      me: { rank: 17, score: 120 },
      generatedAt: FIXED_NOW,
    });
    expect(leaderboard.askedPositionOf()).toBe(VIEWER_ID);
  });

  it('should_return_me_null_when_i_have_no_score', async () => {
    // Arrange
    const leaderboard = new LeaderboardTestBuilder()
      .givenTop([LeaderboardEntryMother.ranked(1, 'ana', 900)])
      .givenIHaveNoScore()
      .build();

    // Act
    const view = await leaderboard.whenViewing('hexa-lines');

    // Assert
    expect(view.me).toBeNull();
  });

  it('should_ask_for_fifty_entries', async () => {
    // Arrange
    const leaderboard = new LeaderboardTestBuilder().build();

    // Act
    await leaderboard.whenViewing('hexa-sort');

    // Assert: the top size of D-12, on the global table of a level game.
    expect(LEADERBOARD_SIZE).toBe(50);
    expect(leaderboard.requestedLimit()).toBe(LEADERBOARD_SIZE);
    expect(leaderboard.requestedTable()).toEqual({ kind: 'level-sum' });
  });

  it('should_throw_not_found_when_the_level_is_not_of_the_game', async () => {
    // Arrange: the level exists, but in Hexa Fit.
    const leaderboard = new LeaderboardTestBuilder()
      .givenPublishedLevel('hexa-fit', SORT_LEVEL)
      .build();

    // Act
    const view = leaderboard.whenViewing('hexa-sort', SORT_LEVEL);

    // Assert
    await expect(view).rejects.toMatchObject({
      kind: 'not_found',
      message: UNKNOWN_LEVEL_MESSAGE,
    });
    expect(leaderboard.requestedTable()).toBeUndefined();
  });

  it('should_throw_invalid_when_a_level_id_is_sent_for_a_game_without_levels', async () => {
    // Arrange
    const leaderboard = new LeaderboardTestBuilder().build();

    // Act
    const view = leaderboard.whenViewing('hexa-lines', SORT_LEVEL);

    // Assert
    await expect(view).rejects.toMatchObject({
      kind: 'invalid',
      message: LEVEL_ID_NOT_ALLOWED_MESSAGE,
    });
    expect(leaderboard.requestedTable()).toBeUndefined();
  });

  it('should_stamp_generated_at_with_the_clock', async () => {
    // Arrange
    const leaderboard = new LeaderboardTestBuilder()
      .givenPublishedLevel('hexa-sort', SORT_LEVEL)
      .build();

    // Act
    const view = await leaderboard.whenViewing('hexa-sort', SORT_LEVEL);

    // Assert
    expect(view.generatedAt).toEqual(FIXED_NOW);
    expect(leaderboard.requestedTable()).toEqual({
      kind: 'level',
      levelId: SORT_LEVEL,
    });
  });
});
