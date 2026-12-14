import { randomUUID } from 'node:crypto';

export interface ProgressSyncPayload {
  readonly gameId: string;
  readonly bestScore: number;
  readonly levels: readonly {
    levelId: string;
    bestScore: number;
    stars?: number | null;
  }[];
}

/**
 * Object Mother for `PUT /api/v1/progress/:gameId` E2E payloads. Can build
 * deliberately malformed payloads (overflowing int4, bad UUID, mismatched
 * gameId) because rejecting them is part of the API contract.
 */
export class ProgressPayloadMother {
  static anEndlessProgress(
    gameId: string,
    bestScore: number,
  ): ProgressSyncPayload {
    return ProgressPayloadMother.build({
      gameId,
      bestScore,
      levels: [],
    });
  }

  static aFitLevelProgress(
    levelId: string,
    bestScore: number,
    stars: number,
  ): ProgressSyncPayload {
    return ProgressPayloadMother.build({
      gameId: 'hexa-fit',
      bestScore: 0,
      levels: [{ levelId, bestScore, stars }],
    });
  }

  static aSortLevelProgress(
    levelId: string,
    bestScore: number,
    stars?: number,
  ): ProgressSyncPayload {
    const entry =
      stars === undefined
        ? { levelId, bestScore }
        : { levelId, bestScore, stars };
    return ProgressPayloadMother.build({
      gameId: 'hexa-sort',
      bestScore: 0,
      levels: [entry],
    });
  }

  static aFitLevelOverflowProgress(): ProgressSyncPayload {
    return ProgressPayloadMother.aFitLevelProgress(
      randomUUID(),
      2_147_483_648,
      2,
    );
  }

  static aMalformedLevelIdProgress(): ProgressSyncPayload {
    return ProgressPayloadMother.aFitLevelProgress('not-a-uuid', 100, 2);
  }

  private static build(data: ProgressSyncPayload): ProgressSyncPayload {
    return {
      gameId: data.gameId,
      bestScore: data.bestScore,
      levels: data.levels.map((level) => ({ ...level })),
    };
  }
}
