import type { GameId } from '../../../src/domain/game/game-id';
import { ADMIN_ACTION_AT, ADMIN_ID } from '../../builders/port-fakes';
import {
  SeedConfigMother,
  SeedConfigTestBuilder,
  type SeedConfigScenario,
} from '../../builders/seed-config-test-builder';

const LEVEL = 'level-1';
const FIXED = SeedConfigMother.fixed();

/** Only `LEVEL` is published, as a Hexa Sort level. */
function aScenario(): SeedConfigScenario {
  return new SeedConfigTestBuilder()
    .givenPublishedLevel('hexa-sort', LEVEL)
    .build();
}

describe('ConfigureSeedUseCase', () => {
  it('should_save_the_game_config_and_record_the_admin_when_the_game_is_per_game', async () => {
    // Arrange
    const scenario = aScenario();

    // Act
    const view = await scenario.whenConfiguring({
      gameId: 'hexa-lines',
      levelId: null,
      config: FIXED,
    });

    // Assert
    expect(scenario.savedConfigs()).toEqual([
      {
        target: { gameId: 'hexa-lines', levelId: null },
        config: FIXED,
        updatedBy: ADMIN_ID,
      },
    ]);
    expect(view).toEqual({
      scope: 'game',
      gameId: 'hexa-lines',
      entry: { config: FIXED, updatedAt: ADMIN_ACTION_AT },
    });
  });

  it('should_save_and_return_only_that_level_when_the_game_is_hexa_sort', async () => {
    // Arrange
    const scenario = aScenario();

    // Act
    const view = await scenario.whenConfiguring({
      gameId: 'hexa-sort',
      levelId: LEVEL,
      config: SeedConfigMother.random(),
    });

    // Assert
    expect(scenario.savedConfigs()).toEqual([
      {
        target: { gameId: 'hexa-sort', levelId: LEVEL },
        config: SeedConfigMother.random(),
        updatedBy: ADMIN_ID,
      },
    ]);
    expect(view).toEqual({
      scope: 'level',
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: LEVEL,
          config: SeedConfigMother.random(),
          updatedAt: ADMIN_ACTION_AT,
        },
      ],
    });
  });

  it.each<[string, GameId, string | null, string, string]>([
    [
      'hexa_sort_has_no_level_id',
      'hexa-sort',
      null,
      'invalid',
      'levelId is required for this game',
    ],
    [
      'hexa_merge_has_a_level_id',
      'hexa-merge',
      LEVEL,
      'invalid',
      'levelId is not allowed for this game',
    ],
    [
      'the_game_is_hexa_fit',
      'hexa-fit',
      null,
      'invalid',
      'this game has no seed',
    ],
    [
      'the_level_is_unknown',
      'hexa-sort',
      'level-404',
      'not_found',
      'unknown levelId for this game',
    ],
  ])(
    'should_reject_without_saving_when_%s',
    async (_case, gameId, levelId, kind, message) => {
      // Arrange
      const scenario = aScenario();

      // Act
      const act = scenario.whenConfiguring({
        gameId,
        levelId,
        config: FIXED,
      });

      // Assert
      await expect(act).rejects.toMatchObject({ kind, message });
      expect(scenario.savedConfigs()).toEqual([]);
    },
  );
});
