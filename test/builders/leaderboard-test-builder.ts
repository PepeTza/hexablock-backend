import type {
  ILeaderboardRepository,
  LeaderboardPosition,
  LeaderboardRow,
} from '../../src/application/ports/leaderboard-repository';
import type { ILevelRepository } from '../../src/application/ports/level-repository';
import {
  GetLeaderboardUseCase,
  type LeaderboardView,
} from '../../src/application/use-cases/get-leaderboard.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import type { LeaderboardTable } from '../../src/domain/leaderboard/leaderboard-table';
import { fixedClock } from './port-fakes';

/** The player who looks at the leaderboard in every scenario. */
export const VIEWER_ID = 'viewer-user-id';

/** Fake `ILeaderboardRepository` that answers what the scenario set up. */
class FakeLeaderboardRepository implements ILeaderboardRepository {
  readonly topCalls: { table: LeaderboardTable; limit: number }[] = [];
  readonly positionCalls: { table: LeaderboardTable; userId: string }[] = [];

  constructor(
    private readonly rows: readonly LeaderboardRow[],
    private readonly position: LeaderboardPosition | null,
  ) {}

  top(
    _gameId: GameId,
    table: LeaderboardTable,
    limit: number,
  ): Promise<readonly LeaderboardRow[]> {
    this.topCalls.push({ table, limit });
    return Promise.resolve(this.rows);
  }

  positionOf(
    _gameId: GameId,
    table: LeaderboardTable,
    userId: string,
  ): Promise<LeaderboardPosition | null> {
    this.positionCalls.push({ table, userId });
    return Promise.resolve(this.position);
  }
}

/** Fake `ILevelRepository` holding the published levels of each game. */
class FakeLevels implements ILevelRepository {
  constructor(private readonly published: ReadonlyMap<string, GameId>) {}

  existingIds(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<Set<string>> {
    return Promise.resolve(
      new Set(levelIds.filter((id) => this.published.get(id) === gameId)),
    );
  }
}

/**
 * Testing API handle for `GET /leaderboard` (CU-14): tests ask for a table
 * and observe the view and what was asked of the repository, never the wiring.
 */
export class LeaderboardScenario {
  constructor(
    private readonly repository: FakeLeaderboardRepository,
    private readonly levels: FakeLevels,
  ) {}

  whenViewing(
    gameId: GameId,
    levelId: string | null = null,
  ): Promise<LeaderboardView> {
    return new GetLeaderboardUseCase(
      this.repository,
      this.levels,
      fixedClock,
    ).execute({ gameId, levelId, userId: VIEWER_ID });
  }

  /** How many rows the use case asked the repository for. */
  requestedLimit(): number | undefined {
    return this.repository.topCalls.at(-1)?.limit;
  }

  /** Which table the use case read. */
  requestedTable(): LeaderboardTable | undefined {
    return this.repository.topCalls.at(-1)?.table;
  }

  /** Whose position the use case asked for. */
  askedPositionOf(): string | undefined {
    return this.repository.positionCalls.at(-1)?.userId;
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * the leaderboard in ubiquitous language, hiding the fakes of the ports.
 */
export class LeaderboardTestBuilder {
  private rows: readonly LeaderboardRow[] = [];
  private position: LeaderboardPosition | null = null;
  private readonly published = new Map<string, GameId>();

  givenTop(rows: readonly LeaderboardRow[]): this {
    this.rows = rows;
    return this;
  }

  givenMyPosition(position: LeaderboardPosition): this {
    this.position = position;
    return this;
  }

  givenIHaveNoScore(): this {
    this.position = null;
    return this;
  }

  givenPublishedLevel(gameId: GameId, levelId: string): this {
    this.published.set(levelId, gameId);
    return this;
  }

  build(): LeaderboardScenario {
    return new LeaderboardScenario(
      new FakeLeaderboardRepository(this.rows, this.position),
      new FakeLevels(this.published),
    );
  }
}
