import { GAME_IDS } from '../../../src/domain/game/game-id';
import {
  GAME_TRAITS,
  levelsUseSeed,
} from '../../../src/domain/game/game-traits';
import { PlayerProgress } from '../../../src/domain/progress/player-progress';
import { ScoreClaim } from '../../../src/domain/score/score-claim';

const LEVEL = '0a000000-0000-4000-8000-00000000000a';

describe('GAME_TRAITS', () => {
  it('should_reject_a_seed_when_the_game_uses_none', () => {
    // Act: every game claims a score with a seed.
    const accepted = GAME_IDS.map(
      (gameId) =>
        ScoreClaim.parse({
          gameId,
          levelId: GAME_TRAITS[gameId].hasLevels ? LEVEL : null,
          score: 10,
          seed: 7,
          moveCount: 1,
          durationMs: 1000,
          finishedAt: new Date('2026-11-23T12:00:00Z'),
        }).ok,
    );

    // Assert: the seed rule follows the trait, never the game's name.
    expect(accepted).toEqual(
      GAME_IDS.map((gameId) => GAME_TRAITS[gameId].usesSeed),
    );
  });

  it('should_reject_stars_when_the_level_game_awards_none', () => {
    // Arrange
    const levelGames = GAME_IDS.filter(
      (gameId) => GAME_TRAITS[gameId].hasLevels,
    );

    // Act: every level game sends a level with 2 stars.
    const accepted = levelGames.map(
      (gameId) =>
        PlayerProgress.parse({
          gameId,
          bestScore: 0,
          levels: [{ levelId: LEVEL, bestScore: 5, stars: 2 }],
        }).ok,
    );

    // Assert: the stars rule follows the trait, never the game's name.
    expect(accepted).toEqual(
      levelGames.map((gameId) => GAME_TRAITS[gameId].awardsStars),
    );
  });

  it('should_use_a_seed_for_levels_only_when_a_level_game_uses_one', () => {
    // Act
    const results = GAME_IDS.map(levelsUseSeed);

    // Assert: Hexa Sort levels draw their tray from a seed; Hexa Fit has none.
    expect(results).toEqual([false, false, true, false]);
  });
});
