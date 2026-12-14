import { PrismaScoreRepository } from '../../../src/adapters/persistence/prisma-score-repository';
import type {
  ScoreOutcome,
  StoredSubmission,
} from '../../../src/application/ports/score-repository';
import { ScoreClaim } from '../../../src/domain/score/score-claim';
import { ScoreClaimMother } from '../score-claim/score-claim-mother';
import { InMemoryScorePrisma } from './in-memory-score-prisma';
import {
  DEFAULT_SCORE_TIME,
  EARLIER_SCORE_TIME,
  OLDER_SCORE_TIME,
  SCORE_PLAYER,
  SCORE_SESSION,
  ScoreRowMother,
} from './score-row-mother';

type Finish = 'usual' | 'before_the_stored_result';

/** Testing API for score persistence and ranking in the Prisma adapter. */
export class PrismaScoreRepositoryTestAPI {
  private best: number | null = null;
  private scores: number[] = [300];
  private finish: Finish = 'usual';
  private storedStatus: 'accepted' | 'rejected' | null = null;
  private outcomes: (ScoreOutcome | null)[] = [];
  private worlds: InMemoryScorePrisma[] = [];
  private loaded: StoredSubmission | null = null;
  private rejectionResult: void = undefined;
  private failure: unknown = null;

  givenThePlayerHasNoEntry(): this {
    this.best = null;
    return this;
  }

  givenAnExistingBest(score = 500): this {
    this.best = score;
    return this;
  }

  givenTheClaimScores(...scores: [number, ...number[]]): this {
    this.scores = scores;
    return this;
  }

  givenTheClaimFinishedEarlierThanTheBest(): this {
    this.finish = 'before_the_stored_result';
    return this;
  }

  givenTheSessionWasStoredAs(status: 'accepted' | 'rejected'): this {
    this.storedStatus = status;
    return this;
  }

  whenRecordingTheAcceptedClaims(): Promise<this> {
    return this.capture(async () => {
      // Competing values start independently from the same persisted baseline.
      for (const score of this.scores) {
        const repository = this.prepareRepository();
        this.outcomes.push(
          await repository.recordAccepted(
            SCORE_PLAYER,
            SCORE_SESSION,
            this.claim(score),
          ),
        );
      }
    });
  }

  whenRecordingTheRejectedClaim(): Promise<this> {
    return this.capture(async () => {
      this.rejectionResult = await this.prepareRepository().recordRejected(
        SCORE_PLAYER,
        SCORE_SESSION,
        this.claim(9),
        'too high',
      );
    });
  }

  whenLookingUpTheSession(): Promise<this> {
    return this.capture(async () => {
      this.loaded = await this.prepareRepository().findBySession(SCORE_SESSION);
    });
  }

  thenTheEntryAndSubmissionArePersisted(): this {
    const world = this.firstWorld();
    expect(this.failure).toBeNull();
    expect(this.outcomes).toEqual([{ personalBest: true, rank: 5 }]);
    expect(world.storedEntry()).toEqual({
      id: 'entry-new',
      userId: SCORE_PLAYER,
      gameId: 'hexa_merge',
      levelId: null,
      bestScore: 300,
      achievedAt: new Date(DEFAULT_SCORE_TIME),
    });
    expect(world.storedSubmission(SCORE_SESSION)).toMatchObject({
      sessionId: SCORE_SESSION,
      status: 'accepted',
      seed: 42n,
    });
    return this;
  }

  thenOnlyTheNewBestReplacesTheStoredEntry(): this {
    expect(this.failure).toBeNull();
    expect(this.outcomes.map((outcome) => outcome?.personalBest)).toEqual([
      false,
      true,
    ]);
    expect(this.worlds.map((world) => world.storedEntry())).toEqual([
      ScoreRowMother.aLeaderboardEntry(),
      ScoreRowMother.aLeaderboardEntry({
        score: 700,
        finishedAt: DEFAULT_SCORE_TIME,
      }),
    ]);
    expect(this.worlds.map((world) => world.holdsTheOriginalEntry())).toEqual([
      true,
      false,
    ]);
    return this;
  }

  thenTheExistingBestAndTimeAreKept(): this {
    expect(this.failure).toBeNull();
    expect(this.outcomes[0]?.personalBest).toBe(false);
    expect(this.firstWorld().holdsTheOriginalEntry()).toBe(true);
    expect(this.firstWorld().storedEntry()).toEqual(
      ScoreRowMother.aLeaderboardEntry(),
    );
    return this;
  }

  thenOnlyTheBestTimeMovesEarlier(): this {
    expect(this.failure).toBeNull();
    expect(this.outcomes[0]?.personalBest).toBe(false);
    expect(this.firstWorld().storedEntry()).toEqual(
      ScoreRowMother.aLeaderboardEntry({ finishedAt: OLDER_SCORE_TIME }),
    );
    return this;
  }

  thenRankUsesScoreAndTheFirstAchievementInTheSameTable(): this {
    expect(this.failure).toBeNull();
    expect(this.outcomes[0]?.rank).toBe(5);
    expect(this.firstWorld().rankingCriteria()).toEqual({
      gameId: 'hexa_merge',
      levelId: null,
      OR: [
        { bestScore: { gt: 500 } },
        { bestScore: 500, achievedAt: { lt: new Date(EARLIER_SCORE_TIME) } },
      ],
    });
    return this;
  }

  thenTheSubmissionIsStoredUnderThePlayersTableLock(): this {
    expect(this.failure).toBeNull();
    expect(this.firstWorld().lockedScope()).toBe(`${SCORE_PLAYER}:hexa-merge:`);
    expect(this.firstWorld().storedSubmission(SCORE_SESSION)?.status).toBe(
      'accepted',
    );
    return this;
  }

  thenTheAcceptedDuplicateIsReportedAsAReplay(): this {
    expect(this.failure).toBeNull();
    expect(this.outcomes).toEqual([null]);
    expect(this.firstWorld().storedEntry()).toBeNull();
    expect(this.firstWorld().storedSubmission(SCORE_SESSION)).toEqual(
      ScoreRowMother.aSubmission('accepted'),
    );
    return this;
  }

  thenTheRejectedDuplicateLeavesTheOriginalSubmission(): this {
    expect(this.failure).toBeNull();
    expect(this.rejectionResult).toBeUndefined();
    expect(this.firstWorld().storedSubmission(SCORE_SESSION)).toEqual(
      ScoreRowMother.aSubmission('rejected'),
    );
    return this;
  }

  thenTheAcceptedSessionIncludesTheCurrentOutcome(): this {
    expect(this.failure).toBeNull();
    expect(this.loaded).toEqual({
      userId: SCORE_PLAYER,
      status: 'accepted',
      outcome: { personalBest: true, rank: 5 },
    });
    return this;
  }

  thenTheRejectedSessionIncludesOnlyItsOwnerAndStatus(): this {
    expect(this.failure).toBeNull();
    expect(this.loaded).toEqual({ userId: SCORE_PLAYER, status: 'rejected' });
    return this;
  }

  private prepareRepository(): PrismaScoreRepository {
    const world = new InMemoryScorePrisma(
      this.best === null
        ? null
        : ScoreRowMother.aLeaderboardEntry({ score: this.best }),
      this.storedStatus === null
        ? null
        : ScoreRowMother.aSubmission(this.storedStatus),
    );
    this.worlds.push(world);
    return new PrismaScoreRepository(world.client());
  }

  private firstWorld(): InMemoryScorePrisma {
    const world = this.worlds[0];
    if (world === undefined) throw new Error('No score scenario was executed');
    return world;
  }

  private claim(score: number): ScoreClaim {
    return ScoreClaim.create(
      ScoreClaimMother.aClaim({
        gameId: 'hexa-merge',
        score,
        seed: 42,
        finishedAt:
          this.finish === 'usual' ? DEFAULT_SCORE_TIME : OLDER_SCORE_TIME,
      }),
    );
  }

  private async capture(action: () => Promise<void>): Promise<this> {
    try {
      await action();
    } catch (error: unknown) {
      this.failure = error;
    }
    return this;
  }
}
