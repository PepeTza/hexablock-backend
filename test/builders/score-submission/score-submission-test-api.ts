import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import { ApplicationError } from '../../../src/application/errors/application-error';
import type {
  IScoreRepository,
  ScoreOutcome,
  StoredSubmission,
} from '../../../src/application/ports/score-repository';
import {
  SubmitScoreUseCase,
  type SubmitScoreResult,
} from '../../../src/application/use-cases/submit-score.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import { BoardConfig } from '../../../src/domain/board/board-config';
import type { IPlausibilityPolicy } from '../../../src/domain/score/plausibility-policy';
import { PlausibilityPolicies } from '../../../src/domain/score/plausibility-policy';
import type {
  ScoreClaimOverrides,
  ScoreLevelName,
} from '../score-claim/score-claim-mother';
import { ScoreClaimMother } from '../score-claim/score-claim-mother';
import { createPlausibilityPolicies } from '../../../src/frameworks/scores/plausibility-policies.factory';
import { BoardConfigMother } from '../board-config/board-config-mother';
import { InMemoryBoardConfigStore } from '../fakes/in-memory-board-config-store';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { SortLevelSpecMother } from '../sort-level-spec/sort-level-spec-mother';

const SERVER_NOW = new Date('2026-11-24T10:00:00.000Z');
const SESSION_ID = 'e3d1c2b4-0000-4000-8000-000000000001';
const USER_IDS = { ana: 'user-ana', beto: 'user-beto' } as const;
const ACCEPTED_OUTCOME: ScoreOutcome = { personalBest: true, rank: 3 };

type PlayerName = keyof typeof USER_IDS;
type PolicyMode = 'default' | 'reject' | 'check-board-size';

class InMemoryScoreRepository implements IScoreRepository {
  private readonly submissions = new Map<string, StoredSubmission>();
  private readonly rejectionReasons: string[] = [];

  constructor(private readonly raceWinner: StoredSubmission | null) {}

  seed(sessionId: string, submission: StoredSubmission): void {
    this.submissions.set(sessionId, submission);
  }

  findBySession(sessionId: string): Promise<StoredSubmission | null> {
    return Promise.resolve(this.submissions.get(sessionId) ?? null);
  }

  recordRejected(
    userId: string,
    sessionId: string,
    _claim: Parameters<IScoreRepository['recordRejected']>[2],
    reason: string,
  ): Promise<void> {
    void _claim;
    this.submissions.set(sessionId, { userId, status: 'rejected' });
    this.rejectionReasons.push(reason);
    return Promise.resolve();
  }

  recordAccepted(
    userId: string,
    sessionId: string,
    _claim: Parameters<IScoreRepository['recordAccepted']>[2],
  ): Promise<ScoreOutcome | null> {
    void _claim;
    if (this.raceWinner !== null) {
      this.submissions.set(sessionId, this.raceWinner);
      return Promise.resolve(null);
    }
    this.submissions.set(sessionId, {
      userId,
      status: 'accepted',
      outcome: ACCEPTED_OUTCOME,
    });
    return Promise.resolve(ACCEPTED_OUTCOME);
  }

  stored(sessionId: string): StoredSubmission | null {
    return this.submissions.get(sessionId) ?? null;
  }

  storedCount(): number {
    return this.submissions.size;
  }

  reasons(): readonly string[] {
    return [...this.rejectionReasons];
  }
}

/** Testing API for score submission, replay, policy and time-window rules. */
export class ScoreSubmissionTestAPI {
  private player: PlayerName = 'ana';
  private claim: ScoreClaimOverrides = {};
  private finishedAt: string | null = null;
  private finishedAtOffsetMs: number | null = null;
  private publishedSortLevel: {
    readonly name: ScoreLevelName;
    readonly radius: number;
    readonly blockedCells: number;
  } | null = null;
  private levelBelongsToAnotherGame = false;
  private mergeRadius: number | null = null;
  private policyMode: PolicyMode = 'default';
  private policyReason = 'rejected by the injected policy';
  private expectedBoardSize: number | null = null;
  private observedBoardSize: number | null = null;
  private initialSubmission: {
    readonly status: 'accepted' | 'rejected';
    readonly player: PlayerName;
  } | null = null;
  private concurrentWinner = false;
  private submitOriginal = false;
  private scores: InMemoryScoreRepository | null = null;
  private result: SubmitScoreResult | null = null;
  private error: unknown = null;

  // GIVEN
  givenTheScoreClaim(overrides: ScoreClaimOverrides): this {
    this.claim = { ...overrides };
    return this;
  }

  givenTheScoreFinishesAfter(offsetMs: number): this {
    this.finishedAtOffsetMs = offsetMs;
    return this;
  }

  givenTheScoreFinishesAt(isoDate: string): this {
    this.finishedAt = isoDate;
    return this;
  }

  givenTheCurrentPlayerIs(player: PlayerName): this {
    this.player = player;
    return this;
  }

  givenAnAcceptedSubmissionAlreadyExists(player: PlayerName = 'ana'): this {
    this.initialSubmission = { status: 'accepted', player };
    return this;
  }

  givenARejectedSubmissionAlreadyExists(): this {
    this.initialSubmission = { status: 'rejected', player: 'ana' };
    return this;
  }

  givenTheOriginalSubmissionWasMade(): this {
    this.submitOriginal = true;
    return this;
  }

  givenAConcurrentSubmissionAlreadyWon(): this {
    this.concurrentWinner = true;
    return this;
  }

  givenAPublishedSortLevel(
    name: ScoreLevelName,
    radius = 2,
    blockedCells = 0,
  ): this {
    this.publishedSortLevel = { name, radius, blockedCells };
    return this;
  }

  givenTheClaimUsesALevelFromAnotherGame(): this {
    this.levelBelongsToAnotherGame = true;
    return this;
  }

  givenTheMergeBoardRadius(radius: number): this {
    this.mergeRadius = radius;
    return this;
  }

  givenEveryPolicyRejectsWith(reason: string): this {
    this.policyMode = 'reject';
    this.policyReason = reason;
    return this;
  }

  givenThePolicyAcceptsBoardsWith(cells: number): this {
    this.policyMode = 'check-board-size';
    this.expectedBoardSize = cells;
    return this;
  }

  // WHEN
  async whenTheScoreIsSubmitted(): Promise<this> {
    const published = new Map<string, GameId>();
    const specs = new Map<string, unknown>();
    if (this.publishedSortLevel !== null) {
      const { name, radius, blockedCells } = this.publishedSortLevel;
      const actor = ScoreClaimMother.aClaim({
        gameId: 'hexa-sort',
        level: name,
      });
      if (actor.levelId !== null) {
        published.set(actor.levelId, 'hexa-sort');
        const blocked = SortLevelSpecMother.everyBoardCell().slice(
          0,
          blockedCells,
        );
        specs.set(
          actor.levelId,
          SortLevelSpecMother.aSpecWith({ radius, blocked }),
        );
      }
    }
    if (this.levelBelongsToAnotherGame) {
      const actor = ScoreClaimMother.aClaim({
        gameId: 'hexa-sort',
        level: 'B',
      });
      if (actor.levelId !== null) published.set(actor.levelId, 'hexa-sort');
      this.claim = {
        ...this.claim,
        gameId: 'hexa-fit',
        score: 500,
        hasLevel: true,
        level: 'B',
      };
    }

    const scores = new InMemoryScoreRepository(
      this.concurrentWinner
        ? {
            userId: USER_IDS[this.player],
            status: 'accepted',
            outcome: { personalBest: false, rank: 9 },
          }
        : null,
    );
    if (this.initialSubmission !== null && !this.submitOriginal) {
      const userId = USER_IDS[this.initialSubmission.player];
      const stored =
        this.initialSubmission.status === 'accepted'
          ? { userId, status: 'accepted' as const, outcome: ACCEPTED_OUTCOME }
          : { userId, status: 'rejected' as const };
      scores.seed(SESSION_ID, stored);
    }
    const boards = new InMemoryBoardConfigStore(SERVER_NOW);
    if (this.mergeRadius !== null) {
      const config = BoardConfigMother.aLargerBoard({
        radius: this.mergeRadius,
      });
      boards.seed('hexa-merge', BoardConfig.create(config.radius), 'admin-1');
    }
    const claim = this.claimWithFinishedAt();
    const useCase = new SubmitScoreUseCase(
      scores,
      new InMemoryLevelRepository(published, specs),
      boards,
      { now: () => SERVER_NOW },
      this.policies(),
    );
    const actor = ScoreClaimMother.aClaim(claim);
    if (this.submitOriginal && this.initialSubmission !== null) {
      try {
        await useCase.execute({
          userId: USER_IDS[this.initialSubmission.player],
          sessionId: SESSION_ID,
          claim: actor,
        });
      } catch (error: unknown) {
        if (
          this.initialSubmission.status !== 'rejected' ||
          !(error instanceof ApplicationError) ||
          error.kind !== 'unprocessable'
        ) {
          this.error = error;
          this.scores = scores;
          return this;
        }
      }
    }
    try {
      this.result = await useCase.execute({
        userId: USER_IDS[this.player],
        sessionId: SESSION_ID,
        claim: actor,
      });
    } catch (error: unknown) {
      this.error = error;
    }
    this.scores = scores;
    return this;
  }

  // THEN
  thenTheScoreWasAccepted(replayed = false): this {
    expect(this.error).toBeNull();
    expect(this.result).toEqual({
      outcome: this.concurrentWinner
        ? { personalBest: false, rank: 9 }
        : ACCEPTED_OUTCOME,
      replayed,
    });
    expect(this.requiredScores().stored(SESSION_ID)?.status).toBe('accepted');
    return this;
  }

  thenTheRejectedScoreWasRecorded(reason: string): this {
    expectApplicationError(this.error, 'unprocessable', 'implausible score');
    expect(this.requiredScores().stored(SESSION_ID)?.status).toBe('rejected');
    expect(this.requiredScores().reasons()).toEqual([reason]);
    return this;
  }

  thenTheExistingRejectedScoreIsStillRejected(): this {
    expectApplicationError(this.error, 'unprocessable', 'implausible score');
    expect(this.requiredScores().stored(SESSION_ID)?.status).toBe('rejected');
    expect(this.requiredScores().reasons()).toEqual([
      'score above 2255 for 1 moves',
    ]);
    return this;
  }

  thenTheSessionIsRejectedAs(
    kind: ApplicationErrorKind,
    message: string,
  ): this {
    expectApplicationError(this.error, kind, message);
    return this;
  }

  thenTheOriginalAcceptedSessionRemainsOwnedBy(player: PlayerName): this {
    expect(this.requiredScores().stored(SESSION_ID)).toMatchObject({
      userId: USER_IDS[player],
      status: 'accepted',
    });
    return this;
  }

  thenNoSubmissionWasStored(): this {
    expect(this.requiredScores().storedCount()).toBe(0);
    return this;
  }

  thenThePolicyCheckedTheBoardSize(cells: number): this {
    expect(this.observedBoardSize).toBe(cells);
    return this;
  }

  private claimWithFinishedAt(): ScoreClaimOverrides {
    const claim = { score: 120, ...this.claim };
    if (this.finishedAtOffsetMs === null) {
      return this.finishedAt === null
        ? claim
        : { ...claim, finishedAt: this.finishedAt };
    }
    return {
      ...claim,
      finishedAt: new Date(
        SERVER_NOW.getTime() + this.finishedAtOffsetMs,
      ).toISOString(),
    };
  }

  private policies() {
    if (this.policyMode === 'default') return createPlausibilityPolicies();
    const rejecting: IPlausibilityPolicy = {
      check: (_claim, boardCells) => {
        void _claim;
        if (this.policyMode === 'check-board-size') {
          this.observedBoardSize = boardCells;
          return boardCells === this.expectedBoardSize
            ? null
            : `unexpected board size: ${boardCells}`;
        }
        return this.policyReason;
      },
    };
    return new PlausibilityPolicies({
      'hexa-lines': rejecting,
      'hexa-fit': rejecting,
      'hexa-sort': rejecting,
      'hexa-merge': rejecting,
    });
  }

  private requiredScores(): InMemoryScoreRepository {
    if (this.scores === null) throw new Error('The score fake is not ready');
    return this.scores;
  }
}
