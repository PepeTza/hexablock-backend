import type { GameId } from '../../../src/domain/game/game-id';
import type {
  LevelResult,
  PlayerProgressProps,
} from '../../../src/domain/progress/player-progress';

/** A level named by its place in the tests, so no `it` holds a technical id. */
export type LevelName = 'A' | 'B' | 'C';

const LEVEL_IDS: Readonly<Record<LevelName, string>> = {
  A: '0a000000-0000-4000-8000-00000000000a',
  B: '0b000000-0000-4000-8000-00000000000b',
  C: '0c000000-0000-4000-8000-00000000000c',
};

/** One completed level, in primitives. */
export interface LevelOverrides {
  readonly level?: LevelName;
  readonly bestScore?: number;
  readonly stars?: number | null;
}

/** What a test may say about a progress, in primitives. */
export interface ProgressOverrides {
  readonly gameId?: GameId;
  readonly bestScore?: number;
  readonly levels?: readonly LevelOverrides[];
}

/** The actors of this Mother, so a Testing API can pick one by name. */
export type ProgressKind = 'anEndlessProgress' | 'aLevelProgress';

/**
 * Object Mother: the progress a player sends or the server keeps for one
 * game (RN-33, RN-36), as the raw props `PlayerProgress` checks. The
 * actor may break a rule on purpose: the domain, not the Mother, decides.
 */
export class PlayerProgressMother {
  /** An endless game (Hexa Lines by default) with no completed level. */
  static anEndlessProgress(
    overrides: ProgressOverrides = {},
  ): PlayerProgressProps {
    return PlayerProgressMother.build({ gameId: 'hexa-lines', ...overrides });
  }

  /** A level game (Hexa Fit by default) with no game best score. */
  static aLevelProgress(
    overrides: ProgressOverrides = {},
  ): PlayerProgressProps {
    return PlayerProgressMother.build({ gameId: 'hexa-fit', ...overrides });
  }

  /** The level result a test names, with its technical id filled in. */
  static level({
    level = 'A',
    bestScore = 100,
    stars = 1,
  }: LevelOverrides): LevelResult {
    return { levelId: LEVEL_IDS[level], bestScore, stars };
  }

  private static build({
    gameId,
    bestScore = 0,
    levels = [],
  }: ProgressOverrides & { gameId: GameId }): PlayerProgressProps {
    return {
      gameId,
      bestScore,
      levels: levels.map((level) => PlayerProgressMother.level(level)),
    };
  }
}
