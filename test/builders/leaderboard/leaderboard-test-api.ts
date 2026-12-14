import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import type {
  ILeaderboardRepository,
  LeaderboardPosition,
  LeaderboardRow,
} from '../../../src/application/ports/leaderboard-repository';
import type { LeaderboardTable } from '../../../src/domain/leaderboard/leaderboard-table';
import {
  GetLeaderboardUseCase,
  type LeaderboardView,
} from '../../../src/application/use-cases/get-leaderboard.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { LeaderboardEntryMother } from './leaderboard-entry-mother';

type TableKind = 'game' | 'level' | 'level-sum';
const VIEWER_ID = 'viewer-user-id';
const SORT_LEVEL_ID = '6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80';
const FIXED_NOW = new Date('2026-11-22T10:00:00.000Z');

class InMemoryLeaderboardRepository implements ILeaderboardRepository {
  constructor(
    private readonly rows: ReadonlyMap<TableKind, readonly LeaderboardRow[]>,
    private readonly positions: ReadonlyMap<
      TableKind,
      LeaderboardPosition | null
    >,
    private readonly expectedGame: GameId,
    private readonly available: boolean,
  ) {}

  top(
    gameId: GameId,
    table: LeaderboardTable,
    limit: number,
  ): Promise<readonly LeaderboardRow[]> {
    this.checkAvailable();
    if (!this.matches(gameId, table)) return Promise.resolve([]);
    return Promise.resolve(
      [...(this.rows.get(table.kind) ?? [])].slice(0, limit),
    );
  }

  positionOf(
    gameId: GameId,
    table: LeaderboardTable,
    userId: string,
  ): Promise<LeaderboardPosition | null> {
    this.checkAvailable();
    return Promise.resolve(
      userId === VIEWER_ID && this.matches(gameId, table)
        ? (this.positions.get(table.kind) ?? null)
        : null,
    );
  }

  private matches(gameId: GameId, table: LeaderboardTable): boolean {
    return (
      gameId === this.expectedGame &&
      (table.kind !== 'level' || table.levelId === SORT_LEVEL_ID)
    );
  }

  private checkAvailable(): void {
    if (!this.available)
      throw new Error('Invalid requests must not query standings');
  }
}

/** Testing API for the leaderboard result, access and error behaviours. */
export class LeaderboardTestAPI {
  private readonly rowCounts = new Map<TableKind, number>();
  private readonly positionData = new Map<
    TableKind,
    { readonly rank: number; readonly score: number } | null
  >();
  private levelOwner: GameId | null = null;
  private gameId: GameId = 'hexa-lines';
  private levelId: string | null = null;
  private view: LeaderboardView | null = null;
  private error: unknown = null;
  private entries: readonly LeaderboardRow[] = [];
  private standingsAvailable = true;

  // GIVEN
  givenTheTableHasEntries(table: TableKind, count: number): this {
    this.rowCounts.set(table, count);
    return this;
  }

  givenThePlayerHasPosition(
    table: TableKind,
    rank: number,
    score: number,
  ): this {
    this.positionData.set(table, { rank, score });
    return this;
  }

  givenThePlayerHasNoPosition(table: TableKind): this {
    this.positionData.set(table, null);
    return this;
  }

  givenTheLeaderboardIsViewedFor(gameId: GameId): this {
    this.gameId = gameId;
    this.levelId = null;
    return this;
  }

  givenTheLeaderboardIsViewedForItsLevel(gameId: GameId): this {
    this.gameId = gameId;
    this.levelId = SORT_LEVEL_ID;
    this.levelOwner = gameId;
    return this;
  }

  givenTheRequestedLevelBelongsToAnotherGame(): this {
    this.gameId = 'hexa-sort';
    this.levelId = SORT_LEVEL_ID;
    this.levelOwner = 'hexa-fit';
    this.standingsAvailable = false;
    return this;
  }

  givenALevelIsSentForAnEndlessGame(): this {
    this.gameId = 'hexa-lines';
    this.levelId = SORT_LEVEL_ID;
    this.standingsAvailable = false;
    return this;
  }

  // WHEN
  async whenTheLeaderboardIsViewed(): Promise<this> {
    const published = new Map<string, GameId>();
    if (this.levelOwner !== null) published.set(SORT_LEVEL_ID, this.levelOwner);
    const rows = new Map<TableKind, readonly LeaderboardRow[]>();
    for (const [table, count] of this.rowCounts) {
      rows.set(
        table,
        Array.from({ length: count }, (_, index) =>
          LeaderboardEntryMother.ranked({
            rank: index + 1,
            username: ['ana', 'beto'][index] ?? `player-${index + 1}`,
            score: index === 0 ? 900 : 701 - index,
          }),
        ),
      );
    }
    const positions = new Map<TableKind, LeaderboardPosition | null>();
    for (const [table, data] of this.positionData) {
      positions.set(
        table,
        data === null
          ? null
          : LeaderboardEntryMother.aPosition(data.rank, data.score),
      );
    }
    this.entries = rows.get(this.levelId === null ? 'game' : 'level') ?? [];
    const repository = new InMemoryLeaderboardRepository(
      rows,
      positions,
      this.gameId,
      this.standingsAvailable,
    );
    try {
      this.view = await new GetLeaderboardUseCase(
        repository,
        new InMemoryLevelRepository(published),
        { now: () => FIXED_NOW },
      ).execute({
        gameId: this.gameId,
        levelId: this.levelId,
        userId: VIEWER_ID,
      });
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheTopAndMyPositionAreReturned(): this {
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      gameId: 'hexa-lines',
      levelId: null,
      entries: this.entries,
      me: { rank: 17, score: 120 },
      generatedAt: FIXED_NOW,
    });
    return this;
  }

  thenTheViewerHasNoPosition(): this {
    expect(this.error).toBeNull();
    expect(this.view?.me).toBeNull();
    return this;
  }

  thenTheTopContainsFiftyEntries(): this {
    expect(this.error).toBeNull();
    expect(this.view?.entries).toHaveLength(50);
    return this;
  }

  thenTheGeneratedAtUsesTheFixedClock(): this {
    expect(this.error).toBeNull();
    expect(this.view?.generatedAt).toEqual(FIXED_NOW);
    expect(this.view?.levelId).toBe(SORT_LEVEL_ID);
    expect(this.view?.entries).toEqual(this.entries);
    return this;
  }

  thenTheRequestIsRejectedAs(
    kind: ApplicationErrorKind,
    message: string,
  ): this {
    expect(this.view).toBeNull();
    expectApplicationError(this.error, kind, message);
    return this;
  }
}
