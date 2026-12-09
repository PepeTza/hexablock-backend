import { type GameId, isLevelGame } from '../game/game-id';
import { levelsUseSeed } from '../game/game-traits';
import { fail, ok, type Result } from '../shared/result';
import type { SeedConfig } from '../seed/seed-config';
import type {
  LevelSpecValidators,
  LevelSpecViolation,
} from './level-spec-validator';

// Messages of the level rules (api-contracts §6).

export const GAME_WITHOUT_LEVELS_MESSAGE = 'this game has no levels';

export const SEED_CONFIG_REQUIRED_MESSAGE =
  'seedConfig is required for this game';

export const SEED_CONFIG_NOT_ALLOWED_MESSAGE =
  'seedConfig is not allowed for this game';

/** The `schemaVersion` has no validator for this game. */
export function unknownSchemaMessage(schemaVersion: number): string {
  return `schemaVersion ${schemaVersion} is not supported for this game`;
}

/** What an admin proposes to publish (CU-17). */
export interface LevelDefinitionProps {
  readonly gameId: GameId;
  readonly schemaVersion: number;
  readonly spec: Record<string, unknown>;
  readonly seedConfig: SeedConfig | null;
  /** The admin who publishes it. */
  readonly publishedBy: string;
}

/**
 * Why a proposed level was refused: the request itself is wrong (`game`,
 * `seed`), or its spec cannot be read (`schema`, `spec`).
 */
export interface LevelRejection {
  readonly reason: 'game' | 'seed' | 'schema' | 'spec';
  readonly message: string;
}

/**
 * Entity: a level of a game, before the catalog gives it its identity
 * (`levelId`) and its order (RN-37). Once published, the level with its id
 * and order is read as `PublishedLevel`, the `LevelDefinition` JSON of
 * api-contracts §6.
 *
 * It only exists once its rules hold: the game has levels, the seed config
 * is there exactly for the games whose levels use a seed, and the spec
 * passes its game's validator (D-16, #101). Immutability and the place at
 * the end of the order stay with the catalog, which appends inside a
 * transaction.
 *
 * Factory Method: `propose` is the only way to build one, and returns the
 * broken rule as a `Result` instead of throwing (#62).
 */
export class LevelDefinition {
  private constructor(private readonly props: LevelDefinitionProps) {}

  /**
   * Checks the rules in the order the API reports them: the game, the seed
   * config, the schema version, then every field of the spec.
   */
  static propose(
    props: LevelDefinitionProps,
    validators: LevelSpecValidators,
  ): Result<LevelDefinition, LevelRejection> {
    const { gameId, schemaVersion, spec, seedConfig } = props;
    if (!isLevelGame(gameId)) {
      return fail({ reason: 'game', message: GAME_WITHOUT_LEVELS_MESSAGE });
    }
    if (levelsUseSeed(gameId) && seedConfig === null) {
      return fail({ reason: 'seed', message: SEED_CONFIG_REQUIRED_MESSAGE });
    }
    if (!levelsUseSeed(gameId) && seedConfig !== null) {
      return fail({ reason: 'seed', message: SEED_CONFIG_NOT_ALLOWED_MESSAGE });
    }
    const validator = validators.find(gameId, schemaVersion);
    if (validator === undefined) {
      return fail({
        reason: 'schema',
        message: unknownSchemaMessage(schemaVersion),
      });
    }
    const violations = validator.validate(spec);
    if (violations.length > 0) {
      return fail({ reason: 'spec', message: describe(violations) });
    }
    return ok(new LevelDefinition({ ...props }));
  }

  get gameId(): GameId {
    return this.props.gameId;
  }

  get schemaVersion(): number {
    return this.props.schemaVersion;
  }

  get spec(): Readonly<Record<string, unknown>> {
    return this.props.spec;
  }

  /** Present exactly for the games whose levels use a seed. */
  get seedConfig(): SeedConfig | null {
    return this.props.seedConfig;
  }

  get publishedBy(): string {
    return this.props.publishedBy;
  }
}

/** One message naming every broken field, e.g. `spec.goals must be ...`. */
function describe(violations: readonly LevelSpecViolation[]): string {
  return violations
    .map((violation) => `${violation.field} ${violation.issue}`)
    .join('; ');
}
