import type { GameId } from '../../src/domain/game/game-id';
import {
  PlayerProgress,
  type PlayerProgressProps,
} from '../../src/domain/progress/player-progress';

/**
 * Object Mother (Testing API): the progress of one game in the states the
 * tests name, so a new field of a progress changes only this file.
 */
export class PlayerProgressMother {
  /** A progress with a game best score and no completed level. */
  static withBestScore(gameId: GameId, bestScore: number): PlayerProgressProps {
    return { gameId, bestScore, levels: [] };
  }

  /** A progress with one completed level and no game best score. */
  static withLevel(
    gameId: GameId,
    levelId: string,
    { bestScore, stars }: { bestScore: number; stars: number | null },
  ): PlayerProgressProps {
    return { gameId, bestScore: 0, levels: [{ levelId, bestScore, stars }] };
  }

  /** The entity the server keeps for that progress. */
  static stored(props: PlayerProgressProps): PlayerProgress {
    return PlayerProgress.create(props);
  }
}
