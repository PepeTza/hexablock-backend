import { type GameId, GAME_IDS } from '../../../src/domain/game/game-id';
import {
  InvalidScoreError,
  ScoreClaim,
} from '../../../src/domain/score/score-claim';
import type { Result } from '../../../src/domain/shared/result';
import {
  ScoreClaimMother,
  type ScoreClaimOverrides,
} from './score-claim-mother';

/**
 * Testing API: the format of a claimed score per game (CU-13,
 * api-contracts §5). `given` records the claims, in primitives; `when`
 * builds them with `ScoreClaimMother` and creates (trusted data, throws)
 * or parses (player input, returns a value) them; `then` checks the
 * claims, the verdict or the failure.
 */
export class ScoreClaimTestAPI {
  private sent: ScoreClaimOverrides[] = [];
  private created: ScoreClaim[] = [];
  private parsed: Result<ScoreClaim>[] = [];
  private error: unknown = null;

  // GIVEN
  givenAClaim(overrides: ScoreClaimOverrides): this {
    this.sent = [overrides];
    return this;
  }

  /** One claim per game, each in its game's own format. */
  givenAClaimFrom(...games: GameId[]): this {
    this.sent = games.map((gameId) => ({ gameId }));
    return this;
  }

  /** Every game claims 10 points in one move and one second, with a seed. */
  givenEveryGameClaimsWithASeed(seed: number): this {
    this.sent = GAME_IDS.map((gameId) => ({
      gameId,
      score: 10,
      seed,
      moveCount: 1,
      durationMs: 1000,
    }));
    return this;
  }

  // WHEN
  whenItIsCreated(): this {
    try {
      this.created = this.sent.map((claim) =>
        ScoreClaim.create(ScoreClaimMother.aClaim(claim)),
      );
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  whenEachIsParsed(): this {
    this.parsed = this.sent.map((claim) =>
      ScoreClaim.parse(ScoreClaimMother.aClaim(claim)),
    );
    return this;
  }

  // THEN
  thenEveryClaimIsCreated(): this {
    expect(this.created.map((claim) => claim.gameId)).toEqual(
      this.sent.map((claim) => claim.gameId),
    );
    return this;
  }

  thenItIsRefusedWith(message: string): this {
    expect(this.error).toBeInstanceOf(InvalidScoreError);
    expect(this.error).toHaveProperty('message', message);
    return this;
  }

  /** The broken rule comes back as a value, not an exception. */
  thenParsingFailsWith(error: string): this {
    expect(this.parsed).toEqual([{ ok: false, error }]);
    return this;
  }

  thenTheParsedScoreIs(score: number): this {
    const [result] = this.parsed;
    expect(result?.ok && result.value.score).toBe(score);
    return this;
  }

  /** Which games had their claim accepted, keyed by game. */
  thenTheAcceptanceIs(accepted: Partial<Record<GameId, boolean>>): this {
    expect(
      Object.fromEntries(
        this.sent.map((claim, index) => [claim.gameId, this.parsed[index]?.ok]),
      ),
    ).toEqual(accepted);
    return this;
  }
}
