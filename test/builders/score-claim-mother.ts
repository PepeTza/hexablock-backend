import type { ScoreClaimProps } from '../../src/domain/score/score-claim';

/**
 * Object Mother (Testing API): score claims in the states the tests name, so
 * a new field of a claim changes only this file.
 */
export class ScoreClaimMother {
  /** A finished Hexa Lines game whose score is within the plausible bound. */
  static plausible(overrides: Partial<ScoreClaimProps> = {}): ScoreClaimProps {
    return {
      gameId: 'hexa-lines',
      levelId: null,
      score: 120,
      seed: 1739201,
      moveCount: 10,
      durationMs: 60_000,
      finishedAt: new Date('2026-11-23T12:00:00Z'),
      ...overrides,
    };
  }

  /** Far above the Hexa Lines bound for one move (2255). */
  static implausible(): ScoreClaimProps {
    return ScoreClaimMother.plausible({ score: 99_999_999, moveCount: 1 });
  }
}
