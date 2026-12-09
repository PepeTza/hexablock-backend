import type { BestResult } from '../../../src/domain/leaderboard/leaderboard-entry';

/** When a result finished, named by how it compares to the others. */
export type Moment = 'earlier' | 'midday' | 'later';

const MOMENTS: Readonly<Record<Moment, Date>> = {
  earlier: new Date('2026-11-20T09:00:00.000Z'),
  midday: new Date('2026-11-20T12:00:00.000Z'),
  later: new Date('2026-11-20T15:00:00.000Z'),
};

/** Object Mother: the results a leaderboard entry compares (RN-43). */
export class BestResultMother {
  /** A result with this score, finished at a named moment. */
  static of(score: number, moment: Moment = 'midday'): BestResult {
    return { score, achievedAt: MOMENTS[moment] };
  }
}
