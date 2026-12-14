import { type GameId, GAME_IDS } from '../../../src/domain/game/game-id';
import { GAME_TRAITS } from '../../../src/domain/game/game-traits';
import {
  InvalidProgressError,
  PlayerProgress,
} from '../../../src/domain/progress/player-progress';
import type { Result } from '../../../src/domain/shared/result';
import {
  type LevelOverrides,
  PlayerProgressMother,
  type ProgressKind,
  type ProgressOverrides,
} from './player-progress-mother';

interface ProgressData {
  readonly kind: ProgressKind;
  readonly overrides: ProgressOverrides;
}

/**
 * Testing API: the progress of one player in one game (RN-33, RN-36).
 * `given` records, in primitives, the progresses the server and the device
 * hold or the ones a player sends; `when` builds them with
 * `PlayerProgressMother` and merges, compares, creates or parses them;
 * `then` checks the resulting progress, verdict or failure.
 */
export class PlayerProgressTestAPI {
  private server: ProgressData | null = null;
  private device: ProgressData | null = null;
  private sent: ProgressData[] = [];

  private merged: PlayerProgress | null = null;
  private mergedBack: PlayerProgress | null = null;
  private mergedTwice: PlayerProgress | null = null;
  private mergedWithItself: PlayerProgress | null = null;
  private equal: boolean | null = null;
  private parsed: Result<PlayerProgress>[] = [];
  private error: unknown = null;

  // GIVEN
  givenTheServerHasTheBest(bestScore: number, gameId?: GameId): this {
    this.server = endless(bestScore, gameId);
    return this;
  }

  givenTheDeviceHasTheBest(bestScore: number, gameId?: GameId): this {
    this.device = endless(bestScore, gameId);
    return this;
  }

  givenTheServerHasLevels(...levels: LevelOverrides[]): this {
    this.server = { kind: 'aLevelProgress', overrides: { levels } };
    return this;
  }

  givenTheDeviceHasLevels(...levels: LevelOverrides[]): this {
    this.device = { kind: 'aLevelProgress', overrides: { levels } };
    return this;
  }

  /** Both sides hold levels of `gameId`, such as Hexa Sort (no stars). */
  givenBothSidesHaveLevelsOf(
    gameId: GameId,
    server: LevelOverrides,
    device: LevelOverrides,
  ): this {
    this.server = {
      kind: 'aLevelProgress',
      overrides: { gameId, levels: [server] },
    };
    this.device = {
      kind: 'aLevelProgress',
      overrides: { gameId, levels: [device] },
    };
    return this;
  }

  givenAnEndlessProgress(overrides: ProgressOverrides): this {
    this.sent = [{ kind: 'anEndlessProgress', overrides }];
    return this;
  }

  givenALevelProgress(overrides: ProgressOverrides): this {
    this.sent = [{ kind: 'aLevelProgress', overrides }];
    return this;
  }

  /** Every level game sends one level (A, best score 5) with these stars. */
  givenEveryLevelGameSendsALevelWith(stars: number): this {
    this.sent = GAME_IDS.filter((gameId) => GAME_TRAITS[gameId].hasLevels).map(
      (gameId) => ({
        kind: 'aLevelProgress',
        overrides: { gameId, levels: [{ level: 'A', bestScore: 5, stars }] },
      }),
    );
    return this;
  }

  // WHEN
  /** Merges the device into the server and the server into the device. */
  whenTheProgressesMerge(): this {
    const server = stored(this.side(this.server));
    const device = stored(this.side(this.device));
    try {
      this.merged = server.merge(device);
      this.mergedBack = device.merge(server);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  /** Merges the device in, then the device again and the result with itself. */
  whenTheProgressesMergeTwice(): this {
    const device = stored(this.side(this.device));
    const once = stored(this.side(this.server)).merge(device);
    this.merged = once;
    this.mergedTwice = once.merge(device);
    this.mergedWithItself = once.merge(once);
    return this;
  }

  whenTheProgressesAreCompared(): this {
    this.equal = stored(this.side(this.server)).equals(
      stored(this.side(this.device)),
    );
    return this;
  }

  /** Loads the progress as trusted, stored data (`create`, which throws). */
  whenItIsCreated(): this {
    try {
      this.sent.forEach(stored);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  /** Reads each progress as a player sent it (`parse`, which returns a value). */
  whenEachIsParsed(): this {
    this.parsed = this.sent.map((data) => PlayerProgress.parse(props(data)));
    return this;
  }

  // THEN
  thenTheBestScoreIsEitherWay(bestScore: number): this {
    expect(this.result(this.merged).bestScore).toBe(bestScore);
    expect(this.result(this.mergedBack).bestScore).toBe(bestScore);
    return this;
  }

  thenTheLevelsAre(...levels: LevelOverrides[]): this {
    expect(this.result(this.merged).levels).toEqual(
      levels.map((level) => PlayerProgressMother.level(level)),
    );
    return this;
  }

  thenTheLevelOrderIs(...levels: LevelOverrides['level'][]): this {
    expect(
      this.result(this.merged).levels.map((level) => level.levelId),
    ).toEqual(
      levels.map((level) => PlayerProgressMother.level({ level }).levelId),
    );
    return this;
  }

  thenMergingAgainChangesNothing(): this {
    const once = this.result(this.merged);
    expect(this.result(this.mergedTwice).equals(once)).toBe(true);
    expect(this.result(this.mergedWithItself).equals(once)).toBe(true);
    return this;
  }

  thenTheyAreEqual(equal: boolean): this {
    expect(this.equal).toBe(equal);
    return this;
  }

  thenItIsRefused(): this {
    expect(this.error).toBeInstanceOf(InvalidProgressError);
    return this;
  }

  thenItIsRefusedWith(message: string): this {
    expect(this.error).toBeInstanceOf(InvalidProgressError);
    expect(this.error).toHaveProperty('message', message);
    return this;
  }

  /** The broken rule comes back as a value, not an exception. */
  thenParsingFailsWith(error: string): this {
    expect(this.parsed).toEqual([{ ok: false, error }]);
    return this;
  }

  thenTheParsedLevelsAre(...levels: LevelOverrides[]): this {
    const [result] = this.parsed;
    expect(result?.ok && result.value.levels).toEqual(
      levels.map((level) => PlayerProgressMother.level(level)),
    );
    return this;
  }

  /** Which games had their progress accepted, keyed by game. */
  thenTheAcceptanceIs(accepted: Partial<Record<GameId, boolean>>): this {
    expect(
      Object.fromEntries(
        this.sent.map((data, index) => [
          props(data).gameId,
          this.parsed[index]?.ok,
        ]),
      ),
    ).toEqual(accepted);
    return this;
  }

  private side(data: ProgressData | null): ProgressData {
    if (data === null) {
      throw new Error('give the server and the device a progress first');
    }
    return data;
  }

  private result(progress: PlayerProgress | null): PlayerProgress {
    if (progress === null) {
      throw new Error('call a when… method that merges first');
    }
    return progress;
  }
}

function endless(bestScore: number, gameId?: GameId): ProgressData {
  return {
    kind: 'anEndlessProgress',
    overrides: gameId === undefined ? { bestScore } : { gameId, bestScore },
  };
}

function props(data: ProgressData) {
  return PlayerProgressMother[data.kind](data.overrides);
}

function stored(data: ProgressData): PlayerProgress {
  return PlayerProgress.create(props(data));
}
