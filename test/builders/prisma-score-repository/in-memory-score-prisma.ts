import { Prisma } from '@prisma/client';
import type { ScoreClient } from '../../../src/adapters/persistence/prisma-score-repository';
import type { StoredLeaderboardRow } from './score-row-mother';

type EntryCreate = Pick<
  Prisma.LeaderboardEntryUncheckedCreateInput,
  'userId' | 'gameId' | 'levelId' | 'bestScore' | 'achievedAt'
>;
type EntryUpdate = Pick<EntryCreate, 'bestScore' | 'achievedAt'>;
type Submission = Prisma.ScoreSubmissionUncheckedCreateInput;

/** Hand-written Prisma slice with one stored entry, a session table, and transaction locking. */
export class InMemoryScorePrisma {
  private inTransaction = false;
  private lockKey: unknown = null;
  private readonly originalEntry: StoredLeaderboardRow | null;
  private readonly submissions = new Map<string, Submission>();
  private rankFilter: Prisma.LeaderboardEntryWhereInput | null = null;

  constructor(
    private entry: StoredLeaderboardRow | null,
    storedSubmission: Submission | null,
  ) {
    this.originalEntry = entry;
    if (storedSubmission !== null) {
      this.submissions.set(storedSubmission.sessionId, storedSubmission);
    }
  }

  client(): ScoreClient {
    // The adapter uses this small promise subset of Prisma's generated delegates.
    return {
      scoreSubmission: this.scoreSubmission,
      leaderboardEntry: this.leaderboardEntry,
      $transaction: async (work: (tx: object) => Promise<unknown>) => {
        this.inTransaction = true;
        try {
          return await work({
            $executeRaw: (_query: TemplateStringsArray, key: unknown) => {
              this.lockKey = key;
              return Promise.resolve(1);
            },
            scoreSubmission: this.scoreSubmission,
            leaderboardEntry: this.leaderboardEntry,
          });
        } finally {
          this.inTransaction = false;
        }
      },
    } as unknown as ScoreClient;
  }

  storedEntry() {
    return this.entry;
  }

  holdsTheOriginalEntry() {
    return this.entry === this.originalEntry;
  }

  storedSubmission(sessionId: string) {
    return this.submissions.get(sessionId);
  }

  lockedScope() {
    return this.lockKey;
  }

  rankingCriteria() {
    return this.rankFilter;
  }

  private readonly scoreSubmission = {
    create: ({ data }: { data: Submission }) => {
      if (this.inTransaction && this.lockKey === null) {
        throw new Error(
          'The table must be locked before inserting a submission',
        );
      }
      if (this.submissions.has(data.sessionId)) {
        throw new Prisma.PrismaClientKnownRequestError('duplicate', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      this.submissions.set(data.sessionId, { ...data });
      return Promise.resolve(data);
    },
    findUnique: ({ where }: { where: { sessionId: string } }) =>
      Promise.resolve(this.submissions.get(where.sessionId) ?? null),
  };

  private readonly leaderboardEntry = {
    findFirst: ({
      where,
    }: {
      where: Pick<EntryCreate, 'userId' | 'gameId' | 'levelId'>;
    }) => {
      const row = this.entry;
      return Promise.resolve(
        row !== null &&
          row.userId === where.userId &&
          row.gameId === where.gameId &&
          row.levelId === where.levelId
          ? row
          : null,
      );
    },
    create: ({ data }: { data: EntryCreate }) => {
      if (
        this.entry !== null ||
        data.gameId !== 'hexa_merge' ||
        data.levelId !== null
      ) {
        throw new Error('Expected a new Hexa Merge leaderboard entry');
      }
      this.entry = {
        ...data,
        id: 'entry-new',
        gameId: data.gameId,
        levelId: data.levelId,
        achievedAt: new Date(data.achievedAt),
      };
      return Promise.resolve(this.entry);
    },
    update: ({ where, data }: { where: { id: string }; data: EntryUpdate }) => {
      if (this.entry === null || this.entry.id !== where.id) {
        throw new Error('Cannot update a missing leaderboard entry');
      }
      this.entry = {
        ...this.entry,
        ...data,
        achievedAt: new Date(data.achievedAt),
      };
      return Promise.resolve(this.entry);
    },
    count: ({ where }: { where: Prisma.LeaderboardEntryWhereInput }) => {
      this.rankFilter = where;
      return Promise.resolve(4);
    },
  };
}
