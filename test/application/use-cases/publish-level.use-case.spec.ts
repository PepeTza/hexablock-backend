import type { GameId } from '../../../src/domain/game/game-id';
import { LevelTestBuilder } from '../../builders/level-test-builder';
import { ADMIN_ID } from '../../builders/port-fakes';
import { SortLevelSpecMother } from '../../builders/sort-level-spec-mother';
import { SeedConfigMother } from '../../builders/seed-config-test-builder';

describe('PublishLevelUseCase', () => {
  it('should_publish_with_the_next_order_when_the_spec_is_valid', async () => {
    // Arrange
    const scenario = new LevelTestBuilder().build();
    await scenario.whenPublishing(SortLevelSpecMother.input());

    // Act
    const level = await scenario.whenPublishing(SortLevelSpecMother.input());

    // Assert
    expect(level.order).toBe(2);
    expect(scenario.published()[1]).toEqual({
      publishedBy: ADMIN_ID,
      gameId: 'hexa-sort',
      schemaVersion: 1,
      spec: { goals: 5 },
      seedConfig: SeedConfigMother.random(),
    });
  });

  it.each<GameId>(['hexa-lines', 'hexa-merge'])(
    'should_reject_with_invalid_when_%s_has_no_levels',
    async (gameId) => {
      // Arrange
      const scenario = new LevelTestBuilder().build();

      // Act
      const act = scenario.whenPublishing(
        SortLevelSpecMother.input({ gameId, seedConfig: null }),
      );

      // Assert
      await expect(act).rejects.toMatchObject({
        kind: 'invalid',
        message: 'this game has no levels',
      });
      expect(scenario.published()).toEqual([]);
    },
  );

  it('should_reject_with_invalid_when_sort_has_no_seed_config', async () => {
    // Arrange
    const scenario = new LevelTestBuilder().build();

    // Act
    const act = scenario.whenPublishing(
      SortLevelSpecMother.input({ seedConfig: null }),
    );

    // Assert
    await expect(act).rejects.toMatchObject({
      kind: 'invalid',
      message: 'seedConfig is required for this game',
    });
  });

  it('should_reject_with_invalid_when_fit_has_a_seed_config', async () => {
    // Arrange
    const scenario = new LevelTestBuilder()
      .givenSupportedSchema('hexa-fit')
      .build();

    // Act
    const act = scenario.whenPublishing(
      SortLevelSpecMother.input({ gameId: 'hexa-fit' }),
    );

    // Assert
    await expect(act).rejects.toMatchObject({
      kind: 'invalid',
      message: 'seedConfig is not allowed for this game',
    });
  });

  it('should_reject_with_unprocessable_when_the_schema_version_is_unknown', async () => {
    // Arrange: no validator for Hexa Fit yet, as in the server today.
    const scenario = new LevelTestBuilder().build();

    // Act
    const act = scenario.whenPublishing(
      SortLevelSpecMother.input({ gameId: 'hexa-fit', seedConfig: null }),
    );

    // Assert
    await expect(act).rejects.toMatchObject({
      kind: 'unprocessable',
      message: 'schemaVersion 1 is not supported for this game',
    });
    expect(scenario.published()).toEqual([]);
  });

  it('should_reject_with_unprocessable_naming_every_field_when_the_spec_breaks_rules', async () => {
    // Arrange
    const scenario = new LevelTestBuilder()
      .givenSpecViolations('hexa-sort', [
        { field: 'spec.goals', issue: 'must be an integer from 1 to 99' },
        { field: 'spec.blocked[0]', issue: 'is outside the board' },
      ])
      .build();

    // Act
    const act = scenario.whenPublishing(SortLevelSpecMother.input());

    // Assert
    await expect(act).rejects.toMatchObject({
      kind: 'unprocessable',
      message:
        'spec.goals must be an integer from 1 to 99; spec.blocked[0] is outside the board',
    });
    expect(scenario.published()).toEqual([]);
  });
});
