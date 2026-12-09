import {
  type Improvement,
  LeaderboardEntry,
} from '../../../src/domain/leaderboard/leaderboard-entry';
import { BestResultMother, type Moment } from './best-result-mother';

/**
 * Testing API: a player's entry in one leaderboard table (RN-43). `given`
 * sets the entry the player already has, if any; `when` records one new
 * result; `then` reads the entry and what the result changed.
 */
export class LeaderboardEntryTestAPI {
  private current: LeaderboardEntry | null = null;
  private improvement: Improvement | null = null;

  // GIVEN
  givenNoEntry(): this {
    this.current = null;
    return this;
  }

  givenTheBest(score: number, moment: Moment = 'midday'): this {
    this.current = LeaderboardEntry.restore(BestResultMother.of(score, moment));
    return this;
  }

  // WHEN
  whenAResultArrives(score: number, moment: Moment = 'midday'): this {
    this.improvement = LeaderboardEntry.record(
      this.current,
      BestResultMother.of(score, moment),
    );
    return this;
  }

  // THEN
  thenTheBestIs(score: number, moment: Moment = 'midday'): this {
    const { entry } = this.result();
    expect({ score: entry.bestScore, achievedAt: entry.achievedAt }).toEqual({
      score,
      achievedAt: BestResultMother.of(score, moment).achievedAt,
    });
    return this;
  }

  thenTheEntryChanged(changed: boolean): this {
    expect(this.result().changed).toBe(changed);
    return this;
  }

  thenItIsAPersonalBest(personalBest: boolean): this {
    expect(this.result().personalBest).toBe(personalBest);
    return this;
  }

  private result(): Improvement {
    if (this.improvement === null) {
      throw new Error('call whenAResultArrives first');
    }
    return this.improvement;
  }
}
