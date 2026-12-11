/** Object Mother: the level a leaderboard request names (api-contracts §5). */
export class LevelIdMother {
  /** A neutral published level; which one does not matter to the rule. */
  static aLevel(): string {
    return LevelIdMother.build('6f1c2a4e-9b8d-4c3a-a1e2-3b4c5d6e7f80');
  }

  private static build(levelId: string): string {
    if (levelId === '') {
      throw new Error('A level id cannot be empty');
    }
    return levelId;
  }
}
