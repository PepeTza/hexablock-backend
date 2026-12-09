import { ADMIN_ACTION_AT } from '../../builders/port-fakes';
import {
  SeedConfigMother,
  SeedConfigTestBuilder,
} from '../../builders/seed-config-test-builder';

describe('GetSeedConfigUseCase', () => {
  it('should_return_the_default_random_with_null_updated_at_when_never_configured', async () => {
    // Arrange
    const scenario = new SeedConfigTestBuilder().build();

    // Act
    const view = await scenario.whenGetting('hexa-merge');

    // Assert
    expect(view).toEqual({
      scope: 'game',
      gameId: 'hexa-merge',
      entry: { config: SeedConfigMother.random(), updatedAt: null },
    });
  });

  it('should_return_the_stored_config_when_the_game_was_configured', async () => {
    // Arrange
    const scenario = new SeedConfigTestBuilder()
      .givenGameConfig(
        'hexa-lines',
        SeedConfigMother.stored(SeedConfigMother.fixed(42)),
      )
      .build();

    // Act
    const view = await scenario.whenGetting('hexa-lines');

    // Assert
    expect(view).toEqual({
      scope: 'game',
      gameId: 'hexa-lines',
      entry: {
        config: SeedConfigMother.fixed(42),
        updatedAt: ADMIN_ACTION_AT,
      },
    });
  });

  it('should_list_every_sort_level_with_its_config_or_the_default', async () => {
    // Arrange
    const scenario = new SeedConfigTestBuilder()
      .givenLevelConfig(
        'level-1',
        SeedConfigMother.stored(SeedConfigMother.fixed(7)),
      )
      .givenUnconfiguredLevel('level-2')
      .build();

    // Act
    const view = await scenario.whenGetting('hexa-sort');

    // Assert
    expect(view).toEqual({
      scope: 'level',
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'level-1',
          config: SeedConfigMother.fixed(7),
          updatedAt: ADMIN_ACTION_AT,
        },
        {
          levelId: 'level-2',
          config: SeedConfigMother.random(),
          updatedAt: null,
        },
      ],
    });
  });

  it('should_reject_with_invalid_when_the_game_is_hexa_fit', async () => {
    // Arrange
    const scenario = new SeedConfigTestBuilder().build();

    // Act
    const act = scenario.whenGetting('hexa-fit');

    // Assert
    await expect(act).rejects.toMatchObject({
      kind: 'invalid',
      message: 'this game has no seed',
    });
  });
});
