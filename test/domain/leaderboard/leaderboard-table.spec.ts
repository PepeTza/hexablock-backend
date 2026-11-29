import { leaderboardTableOf } from '../../../src/domain/leaderboard/leaderboard-table';

const LEVEL_ID = '6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80';

describe('leaderboardTableOf', () => {
  it('should_use_the_game_table_when_the_game_has_no_levels', () => {
    // Act
    const table = leaderboardTableOf('hexa-lines', null);

    // Assert
    expect(table).toEqual({ kind: 'game' });
  });

  it('should_reject_a_level_id_when_the_game_has_no_levels', () => {
    // Act
    const table = leaderboardTableOf('hexa-merge', LEVEL_ID);

    // Assert
    expect(table).toBeNull();
  });

  it('should_use_the_level_table_when_a_level_game_gets_a_level_id', () => {
    // Act
    const table = leaderboardTableOf('hexa-sort', LEVEL_ID);

    // Assert
    expect(table).toEqual({ kind: 'level', levelId: LEVEL_ID });
  });

  it('should_sum_the_levels_when_a_level_game_gets_no_level_id', () => {
    // Act
    const table = leaderboardTableOf('hexa-fit', null);

    // Assert: the global table of a level game adds its levels (RN-34).
    expect(table).toEqual({ kind: 'level-sum' });
  });
});
