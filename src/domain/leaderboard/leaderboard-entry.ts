/** A score and when the game that made it finished. */
export interface BestResult {
  readonly score: number;
  readonly achievedAt: Date;
}

/**
 * RN-43: `a` ranks above `b` with a higher score, or with the same score
 * achieved earlier. Two queries repeat this rule in SQL and must keep
 * matching it: the rank query of the score repository
 * (`prisma-score-repository.ts`) and the `RANK() OVER (...)` of the
 * leaderboard repository (`prisma-leaderboard-repository.ts`).
 */
export function ranksAbove(a: BestResult, b: BestResult): boolean {
  return (
    a.score > b.score ||
    (a.score === b.score && a.achievedAt.getTime() < b.achievedAt.getTime())
  );
}

/** What recording a result did to the player's entry. */
export interface Improvement {
  /** The entry after the result: the new one, or the one kept. */
  readonly entry: LeaderboardEntry;
  /** `true` when the entry must be saved. */
  readonly changed: boolean;
  /** `true` when the result is a new best score for the player. */
  readonly personalBest: boolean;
}

/**
 * Entity: a player's place in one leaderboard table (the variant, and the
 * level in Hexa Fit and Hexa Sort), holding their best result. Invariant
 * (RN-43): it only improves, and on an equal score the result that finished
 * first keeps the place, even if it arrives later from the offline queue
 * (#46). The repository loads and saves it inside its transaction and lock;
 * the decision is made here (#100).
 */
export class LeaderboardEntry {
  private constructor(private readonly best: BestResult) {}

  /** An entry read from storage, already valid. */
  static restore(best: BestResult): LeaderboardEntry {
    return new LeaderboardEntry({ ...best });
  }

  /**
   * Records an accepted result: it creates the entry when the player has
   * none, and otherwise improves `current` only when the result ranks above
   * it.
   */
  static record(
    current: LeaderboardEntry | null,
    result: BestResult,
  ): Improvement {
    if (current === null) {
      return {
        entry: LeaderboardEntry.restore(result),
        changed: true,
        personalBest: true,
      };
    }
    return current.improveWith(result);
  }

  get bestScore(): number {
    return this.best.score;
  }

  get achievedAt(): Date {
    return this.best.achievedAt;
  }

  private improveWith(result: BestResult): Improvement {
    if (!ranksAbove(result, this.best)) {
      return { entry: this, changed: false, personalBest: false };
    }
    return {
      entry: LeaderboardEntry.restore(result),
      changed: true,
      // An equal score that only finished earlier moves the date, not the
      // player's best.
      personalBest: result.score > this.best.score,
    };
  }
}
