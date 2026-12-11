import type { GameId } from '../../../src/domain/game/game-id';
import { GAME_TRAITS } from '../../../src/domain/game/game-traits';
import { ScoreClaim } from '../../../src/domain/score/score-claim';
import { createPlausibilityPolicies } from '../../../src/frameworks/scores/plausibility-policies.factory';
import { ScoreClaimMother } from '../score-claim/score-claim-mother';

/** The claim a plausibility test names: 10 moves in one minute by default. */
export interface PlausibleClaim {
  readonly gameId: GameId;
  readonly score: number;
  readonly moveCount?: number;
  readonly durationMs?: number;
}

/** The radius-2 board every game has unless a test names another (#47). */
const STANDARD_BOARD_CELLS = 19;

/**
 * Testing API: whether a claimed score could be reached in its game
 * (RN-39). `given` records the claim, in primitives; `when` builds it with
 * `ScoreClaimMother` and asks the game's policy, wired by the production
 * `createPlausibilityPolicies()` so the mapping of games to policies is not
 * duplicated here; `then` checks the verdict: `null` when plausible, else
 * the reason.
 */
export class PlausibilityTestAPI {
  private claim: PlausibleClaim | null = null;
  private boardCells = STANDARD_BOARD_CELLS;
  private verdict: string | null | undefined = undefined;

  // GIVEN
  givenAClaim(claim: PlausibleClaim): this {
    this.claim = claim;
    return this;
  }

  /** The cells of the board the game was played on (#47). */
  givenABoardOf(cells: number): this {
    this.boardCells = cells;
    return this;
  }

  // WHEN
  whenThePolicyChecksIt(): this {
    if (this.claim === null) {
      throw new Error('call givenAClaim first');
    }
    const { gameId, score, moveCount = 10, durationMs = 60_000 } = this.claim;
    const claim = ScoreClaim.create(
      ScoreClaimMother.aClaim({
        gameId,
        score,
        moveCount,
        durationMs,
        seed: GAME_TRAITS[gameId].usesSeed ? 7 : null,
      }),
    );
    this.verdict = createPlausibilityPolicies()
      .for(gameId)
      .check(claim, this.boardCells);
    return this;
  }

  // THEN
  thenItIsAccepted(): this {
    return this.thenTheVerdictIs(null);
  }

  thenItIsRejectedBecause(reason: string): this {
    return this.thenTheVerdictIs(reason);
  }

  /** `null` when plausible, else the reason it is not. */
  thenTheVerdictIs(reason: string | null): this {
    expect(this.verdict).toBe(reason);
    return this;
  }
}
