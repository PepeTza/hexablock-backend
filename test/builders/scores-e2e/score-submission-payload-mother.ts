import { randomUUID } from 'node:crypto';

export type ScoreSubmissionPayload = Record<string, unknown>;

/**
 * Object Mother for `POST /api/v1/scores` E2E payloads. Can build deliberately
 * malformed or implausible payloads because validating and rejecting them is
 * part of the API contract.
 */
export class ScoreSubmissionPayloadMother {
  /** A plausible Hexa Sort score of 10 moves on the run's level. */
  static aSortScore(
    levelId: string,
    score: number,
    overrides: ScoreSubmissionPayload = {},
  ): ScoreSubmissionPayload {
    return ScoreSubmissionPayloadMother.build({
      sessionId: randomUUID(),
      gameId: 'hexa-sort',
      levelId,
      score,
      seed: 1739201,
      moveCount: 10,
      durationMs: 60_000,
      finishedAt: '2026-11-23T12:00:00Z',
      ...overrides,
    });
  }

  /** A day ahead of the server, far past the allowed clock skew. */
  static tomorrowIso(): string {
    return new Date(Date.now() + 24 * 60 * 60_000).toISOString();
  }

  private static build(data: ScoreSubmissionPayload): ScoreSubmissionPayload {
    return { ...data };
  }
}
