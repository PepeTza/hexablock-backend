/**
 * When a game may have finished for its score to count (issue #46). The
 * leaderboard breaks ties by the earliest `finishedAt` (RN-43), and that
 * date comes from the client, so it must fall inside this window.
 */
export interface ScoreTimeWindow {
  /** No real game finished before the launch date. */
  readonly earliest: Date;
  /** How far ahead a phone clock may run before a date counts as future. */
  readonly clockSkewMs: number;
}

/** The window of api-contracts §5. Changing it changes only this value. */
export const SCORE_TIME_WINDOW: ScoreTimeWindow = {
  earliest: new Date('2026-11-01T00:00:00Z'),
  clockSkewMs: 5 * 60_000,
};

/** The broken window rule, or `null` when `finishedAt` is inside it. */
export function finishedAtViolation(
  finishedAt: Date,
  now: Date,
  window: ScoreTimeWindow = SCORE_TIME_WINDOW,
): string | null {
  // Some ISO 8601 forms pass the DTO but give an Invalid Date (NaN), which
  // every comparison below would let through.
  if (Number.isNaN(finishedAt.getTime())) {
    return 'finishedAt must be a valid date';
  }
  if (finishedAt.getTime() > now.getTime() + window.clockSkewMs) {
    return 'finishedAt must not be later than the server time';
  }
  if (finishedAt.getTime() < window.earliest.getTime()) {
    return `finishedAt must not be before ${window.earliest.toISOString()}`;
  }
  return null;
}
