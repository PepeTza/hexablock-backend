import { exactKeys, isRecord } from './json-shape';
import type { LevelSpecViolation } from './level-spec-validator';

/** An axial hex coordinate of a level spec (api-contracts §6, D-21). */
export interface AxialCell {
  readonly q: number;
  readonly r: number;
}

/**
 * The cell when `value` has exactly the safe integer fields `q` and `r`, or
 * `null` after reporting why it does not. Shared by the Fit and Sort specs.
 */
export function checkCell(
  value: unknown,
  path: string,
  out: LevelSpecViolation[],
): AxialCell | null {
  if (!isRecord(value)) {
    out.push({ field: path, issue: 'must be an object with q and r' });
    return null;
  }
  const keyIssues = exactKeys(value, ['q', 'r'], path);
  out.push(...keyIssues);
  // A missing q or r is already reported by `exactKeys`, once (#126).
  const notInteger = (['q', 'r'] as const).some(
    (key) => key in value && !Number.isSafeInteger(value[key]),
  );
  if (notInteger) {
    out.push({ field: path, issue: 'q and r must be integers' });
    return null;
  }
  const { q, r } = value;
  return keyIssues.length === 0 ? { q: Number(q), r: Number(r) } : null;
}
