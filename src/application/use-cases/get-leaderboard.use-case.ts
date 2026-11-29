import type { GameId } from '../../domain/game/game-id';
import {
  LEADERBOARD_SIZE,
  type LeaderboardTable,
  leaderboardTableOf,
} from '../../domain/leaderboard/leaderboard-table';
import { ApplicationError } from '../errors/application-error';
import { UNKNOWN_LEVEL_MESSAGE } from '../errors/progress-messages';
import { LEVEL_ID_NOT_ALLOWED_MESSAGE } from '../errors/seed-messages';
import type { IClock } from '../ports/clock';
import type {
  ILeaderboardRepository,
  LeaderboardPosition,
  LeaderboardRow,
} from '../ports/leaderboard-repository';
import type { ILevelRepository } from '../ports/level-repository';

export interface GetLeaderboardInput {
  readonly gameId: GameId;
  readonly levelId: string | null;
  /** The player who asks; their own place goes in `me`. */
  readonly userId: string;
}

/** The answer of `GET /leaderboard/{gameId}` (api-contracts §5). */
export interface LeaderboardView {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly entries: readonly LeaderboardRow[];
  readonly me: LeaderboardPosition | null;
  readonly generatedAt: Date;
}

/** CU-14: the top of a ranking and the caller's own place in it. */
export class GetLeaderboardUseCase {
  constructor(
    private readonly repository: ILeaderboardRepository,
    private readonly levels: ILevelRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: GetLeaderboardInput): Promise<LeaderboardView> {
    const { gameId, levelId, userId } = input;
    const table = await this.tableFor(gameId, levelId);
    const [entries, me] = await Promise.all([
      this.repository.top(gameId, table, LEADERBOARD_SIZE),
      this.repository.positionOf(gameId, table, userId),
    ]);
    return { gameId, levelId, entries, me, generatedAt: this.clock.now() };
  }

  private async tableFor(
    gameId: GameId,
    levelId: string | null,
  ): Promise<LeaderboardTable> {
    const table = leaderboardTableOf(gameId, levelId);
    if (table === null) {
      throw new ApplicationError('invalid', LEVEL_ID_NOT_ALLOWED_MESSAGE);
    }
    if (table.kind === 'level') {
      await this.assertLevelExists(gameId, table.levelId);
    }
    return table;
  }

  /** Published levels are never deleted (RN-37), so checking first is safe. */
  private async assertLevelExists(
    gameId: GameId,
    levelId: string,
  ): Promise<void> {
    const existing = await this.levels.existingIds(gameId, [levelId]);
    if (!existing.has(levelId)) {
      throw new ApplicationError('not_found', UNKNOWN_LEVEL_MESSAGE);
    }
  }
}
