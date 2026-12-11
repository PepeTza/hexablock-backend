import type { GameId } from '../../../src/domain/game/game-id';
import {
  type LeaderboardTable,
  leaderboardTableOf,
} from '../../../src/domain/leaderboard/leaderboard-table';
import { LevelIdMother } from './level-id-mother';

/**
 * Testing API: which leaderboard table a request reads (api-contracts §5,
 * RN-34). `given` records the game and whether a level is named; `when`
 * picks the table; `then` checks which table it is, or that the request is
 * refused.
 */
export class LeaderboardTableTestAPI {
  private game: GameId = 'hexa-lines';
  private namesALevel = false;
  private levelId: string | null = null;
  private table: LeaderboardTable | null | undefined = undefined;

  // GIVEN
  givenTheGame(gameId: GameId): this {
    this.game = gameId;
    return this;
  }

  givenALevel(): this {
    this.namesALevel = true;
    return this;
  }

  givenNoLevel(): this {
    this.namesALevel = false;
    return this;
  }

  // WHEN
  whenTheTableIsChosen(): this {
    this.levelId = this.namesALevel ? LevelIdMother.aLevel() : null;
    this.table = leaderboardTableOf(this.game, this.levelId);
    return this;
  }

  // THEN
  thenItIsTheGameTable(): this {
    expect(this.result()).toEqual({ kind: 'game' });
    return this;
  }

  thenItIsTheTableOfThatLevel(): this {
    expect(this.result()).toEqual({ kind: 'level', levelId: this.levelId });
    return this;
  }

  thenItIsTheSumOfTheLevels(): this {
    expect(this.result()).toEqual({ kind: 'level-sum' });
    return this;
  }

  thenTheRequestIsRefused(): this {
    expect(this.result()).toBeNull();
    return this;
  }

  private result(): LeaderboardTable | null {
    if (this.table === undefined) {
      throw new Error('call whenTheTableIsChosen first');
    }
    return this.table;
  }
}
