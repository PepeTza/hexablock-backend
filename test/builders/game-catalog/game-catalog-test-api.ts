import {
  type GameId,
  isGameId,
  isLevelGame,
} from '../../../src/domain/game/game-id';
import { levelsUseSeed } from '../../../src/domain/game/game-traits';

/**
 * Testing API: the game catalog (RNF-01), the one place that names the
 * games and their traits. `given` records the game or the raw value read
 * from outside; `when` asks the catalog one question; `then` checks the
 * answer.
 */
export class GameCatalogTestAPI {
  private game: GameId | null = null;
  private value: unknown = undefined;
  private answer: boolean | null = null;

  // GIVEN
  givenTheGame(gameId: GameId): this {
    this.game = gameId;
    this.value = gameId;
    return this;
  }

  givenAValueFromOutside(value: unknown): this {
    this.value = value;
    return this;
  }

  // WHEN
  whenAskedIfItIsAGame(): this {
    this.answer = isGameId(this.value);
    return this;
  }

  whenAskedIfItIsPlayedByLevels(): this {
    this.answer = isLevelGame(this.theGame());
    return this;
  }

  whenAskedIfItsLevelsUseASeed(): this {
    this.answer = levelsUseSeed(this.theGame());
    return this;
  }

  // THEN
  thenTheAnswerIs(expected: boolean): this {
    if (this.answer === null) {
      throw new Error('call a when… method first');
    }
    expect(this.answer).toBe(expected);
    return this;
  }

  private theGame(): GameId {
    if (this.game === null) {
      throw new Error('call givenTheGame first');
    }
    return this.game;
  }
}
