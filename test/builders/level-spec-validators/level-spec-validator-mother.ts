import type { GameId } from '../../../src/domain/game/game-id';
import type { ILevelSpecValidator } from '../../../src/domain/level/level-spec-validator';

/** What a test may name about a validator stub. */
export interface LevelSpecValidatorOverrides {
  readonly gameId?: GameId;
  readonly schemaVersion?: number;
}

/**
 * Object Mother: level spec validator stubs, identified only by game and
 * schema version; they accept every spec, since the registry never calls
 * them. A new instance on every call, so identity checks stay meaningful.
 */
export class LevelSpecValidatorMother {
  /** A validator for Hexa Sort spec v1 unless the test names another. */
  static aValidator(
    overrides: LevelSpecValidatorOverrides = {},
  ): ILevelSpecValidator {
    return LevelSpecValidatorMother.build({
      gameId: 'hexa-sort',
      schemaVersion: 1,
      ...overrides,
    });
  }

  private static build(data: Required<LevelSpecValidatorOverrides>) {
    if (!Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) {
      throw new Error(`Invalid schema version ${data.schemaVersion}`);
    }
    return {
      gameId: data.gameId,
      schemaVersion: data.schemaVersion,
      validate: () => [],
    } satisfies ILevelSpecValidator;
  }
}
