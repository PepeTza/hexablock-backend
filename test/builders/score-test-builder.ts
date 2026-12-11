import type {
  IScoreRepository,
  ScoreOutcome,
  StoredSubmission,
} from '../../src/application/ports/score-repository';
import {
  SubmitScoreUseCase,
  type SubmitScoreResult,
} from '../../src/application/use-cases/submit-score.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import {
  PlausibilityPolicies,
  type IPlausibilityPolicy,
} from '../../src/domain/score/plausibility-policy';
import { createPlausibilityPolicies } from '../../src/frameworks/scores/plausibility-policies.factory';
import type {
  ScoreClaim,
  ScoreClaimProps,
} from '../../src/domain/score/score-claim';
import { BoardConfig } from '../../src/domain/board/board-config';
import { InMemoryBoardConfigStore } from './fakes/in-memory-board-config-store';
import { FakeLevelRepository } from './port-fakes';
import { SortLevelSpecMother } from './sort-level-spec/sort-level-spec-mother';

/** The server time of every scenario unless a test sets another. */
export const SERVER_NOW = new Date('2026-11-24T10:00:00Z');

/** The outcome the fake log gives every accepted submission. */
export const ACCEPTED_OUTCOME: ScoreOutcome = { personalBest: true, rank: 3 };

/** Fake log: stores submissions by `sessionId`, always ranks 3rd. */
class InMemoryScoreRepository implements IScoreRepository {
  readonly stored = new Map<string, StoredSubmission>();
  readonly rejected: string[] = [];

  /** When set, `recordAccepted` loses a race against this submission. */
  constructor(
    private readonly raceWinner: StoredSubmission | null,
    earlier: ReadonlyMap<string, StoredSubmission>,
  ) {
    for (const [sessionId, submission] of earlier) {
      this.stored.set(sessionId, submission);
    }
  }

  findBySession(sessionId: string): Promise<StoredSubmission | null> {
    return Promise.resolve(this.stored.get(sessionId) ?? null);
  }

  recordRejected(
    userId: string,
    sessionId: string,
    _claim: ScoreClaim,
    reason: string,
  ): Promise<void> {
    this.stored.set(sessionId, { userId, status: 'rejected' });
    this.rejected.push(reason);
    return Promise.resolve();
  }

  recordAccepted(
    userId: string,
    sessionId: string,
  ): Promise<ScoreOutcome | null> {
    if (this.raceWinner) {
      this.stored.set(sessionId, this.raceWinner);
      return Promise.resolve(null);
    }
    this.stored.set(sessionId, {
      userId,
      status: 'accepted',
      outcome: ACCEPTED_OUTCOME,
    });
    return Promise.resolve(ACCEPTED_OUTCOME);
  }
}

/**
 * Testing API handle for `POST /scores` (CU-13): tests submit claims and
 * observe the answer and what the log stored, never the wiring.
 */
export class ScoreScenario {
  constructor(
    private readonly scores: InMemoryScoreRepository,
    private readonly levels: FakeLevelRepository,
    private readonly boards: InMemoryBoardConfigStore,
    private readonly now: Date,
    private readonly plausibility: PlausibilityPolicies,
    private readonly checkedBoards: readonly number[],
  ) {}

  whenSubmitting(
    userId: string,
    sessionId: string,
    claim: ScoreClaimProps,
  ): Promise<SubmitScoreResult> {
    const clock = { now: () => this.now };
    return new SubmitScoreUseCase(
      this.scores,
      this.levels,
      this.boards,
      clock,
      this.plausibility,
    ).execute({
      userId,
      sessionId,
      claim,
    });
  }

  /** Whether the log stored the session as accepted or rejected. */
  storedStatusOf(sessionId: string): StoredSubmission['status'] | undefined {
    return this.scores.stored.get(sessionId)?.status;
  }

  /** How many sessions the log stored. */
  storedSessionCount(): number {
    return this.scores.stored.size;
  }

  /** The board cells each policy check received, in order. */
  checkedBoardCells(): readonly number[] {
    return this.checkedBoards;
  }

  /** The reasons logged for every rejected submission, in order. */
  rejectedReasons(): readonly string[] {
    return this.scores.rejected;
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * score submission in ubiquitous language, hiding the fakes of the ports.
 */
export class ScoreTestBuilder {
  private readonly published = new Map<string, GameId>();
  private readonly specs = new Map<string, unknown>();
  private mergeRadius: number | null = null;
  private readonly checkedBoards: number[] = [];
  private raceWinner: StoredSubmission | null = null;
  private readonly earlier = new Map<string, StoredSubmission>();
  private now = SERVER_NOW;
  private plausibility = createPlausibilityPolicies();

  givenPublishedLevel(gameId: GameId, levelId: string): this {
    this.published.set(levelId, gameId);
    return this;
  }

  /** A published Hexa Sort level whose board has this radius and blocked cells. */
  givenAPublishedSortLevelOf(
    levelId: string,
    radius: number,
    blockedCells: number,
  ): this {
    const blocked = SortLevelSpecMother.everyBoardCell().slice(0, blockedCells);
    this.published.set(levelId, 'hexa-sort');
    this.specs.set(levelId, SortLevelSpecMother.aSpecWith({ radius, blocked }));
    return this;
  }

  /** The admin configured the Hexa Merge board with this radius (#47). */
  givenTheMergeBoardRadius(radius: number): this {
    this.mergeRadius = radius;
    return this;
  }

  /** Every game's policy accepts, recording the board cells it was given. */
  givenEveryPolicyRecordsTheBoard(): this {
    const recording: IPlausibilityPolicy = {
      check: (_claim, boardCells) => {
        this.checkedBoards.push(boardCells);
        return null;
      },
    };
    this.plausibility = new PlausibilityPolicies({
      'hexa-lines': recording,
      'hexa-fit': recording,
      'hexa-sort': recording,
      'hexa-merge': recording,
    });
    return this;
  }

  /** A concurrent request stores the session first with this submission. */
  givenARaceLostTo(winner: StoredSubmission): this {
    this.raceWinner = winner;
    return this;
  }

  /** The player's session was accepted earlier with the shared outcome. */
  givenAnAcceptedSession(userId: string, sessionId: string): this {
    this.earlier.set(sessionId, {
      userId,
      status: 'accepted',
      outcome: ACCEPTED_OUTCOME,
    });
    return this;
  }

  /** The server time when the claim arrives. */
  givenNow(now: Date): this {
    this.now = now;
    return this;
  }

  /** Every game's policy rejects with this reason, whatever the claim. */
  givenEveryPolicyRejectsWith(reason: string): this {
    const rejecting: IPlausibilityPolicy = { check: () => reason };
    this.plausibility = new PlausibilityPolicies({
      'hexa-lines': rejecting,
      'hexa-fit': rejecting,
      'hexa-sort': rejecting,
      'hexa-merge': rejecting,
    });
    return this;
  }

  build(): ScoreScenario {
    const boards = new InMemoryBoardConfigStore(this.now);
    if (this.mergeRadius !== null) {
      boards.seed(
        'hexa-merge',
        BoardConfig.create(this.mergeRadius),
        'admin-id',
      );
    }
    for (const [levelId, gameId] of this.published) {
      if (gameId === 'hexa-sort' && !this.specs.has(levelId)) {
        this.specs.set(levelId, SortLevelSpecMother.contractExample());
      }
    }
    return new ScoreScenario(
      new InMemoryScoreRepository(this.raceWinner, this.earlier),
      new FakeLevelRepository(this.published, this.specs),
      boards,
      this.now,
      this.plausibility,
      this.checkedBoards,
    );
  }
}
