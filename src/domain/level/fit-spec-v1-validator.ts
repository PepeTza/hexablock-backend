import type { GameId } from '../game/game-id';
import { checkCell } from './axial-cell';
import { asList, exactKeys, isRecord } from './json-shape';
import type {
  ILevelSpecValidator,
  LevelSpecViolation,
} from './level-spec-validator';

/**
 * Limits of the `hexa-fit` spec v1, exactly as api-contracts §6 lists them.
 * A piece id names a catalog shape (D-07): `p<cells>-<number>`, 1 to 5 cells
 * and 01 to 99. A new limit is a new schema version.
 */
export const FIT_SPEC_V1 = {
  pieceIdFormat: /^p[1-5]-(0[1-9]|[1-9][0-9])$/,
} as const;

const SPEC_KEYS = ['figure', 'pieces', 'starThresholds'] as const;
const THRESHOLD_KEYS = ['twoStars', 'threeStars'] as const;

/**
 * Strategy: the format checks of a `hexa-fit` level, schema version 1
 * (api-contracts §6, rules 1-4): the exact fields, a figure of distinct
 * integer cells, piece ids in the catalog format and two increasing star
 * thresholds. Whether the pieces are in the catalog, cover the figure and
 * solve it is checked by the panel and the game (RN-13, D-16), not here.
 */
export class FitSpecV1Validator implements ILevelSpecValidator {
  readonly gameId: GameId = 'hexa-fit';
  readonly schemaVersion = 1;

  validate(spec: unknown): readonly LevelSpecViolation[] {
    if (!isRecord(spec)) {
      return [{ field: 'spec', issue: 'must be an object' }];
    }
    const out = exactKeys(spec, SPEC_KEYS, 'spec');
    if ('figure' in spec) checkFigure(spec.figure, out);
    if ('pieces' in spec) checkPieces(spec.pieces, out);
    if ('starThresholds' in spec) checkThresholds(spec.starThresholds, out);
    return out;
  }
}

/** Rule 2: a non-empty array of distinct cells with integer `q` and `r`. */
function checkFigure(value: unknown, out: LevelSpecViolation[]): void {
  const cells = asList(value);
  if (cells === null || cells.length === 0) {
    out.push({
      field: 'spec.figure',
      issue: 'must be a non-empty array of cells',
    });
    return;
  }
  const used = new Set<string>();
  cells.forEach((item, index) => {
    const path = `spec.figure[${index}]`;
    const cell = checkCell(item, path, out);
    if (cell === null) return;
    const key = `${cell.q},${cell.r}`;
    if (used.has(key)) {
      out.push({ field: path, issue: 'repeats a cell already used' });
      return;
    }
    used.add(key);
  });
}

/** Rule 3: a non-empty array of catalog ids; a shape may repeat. */
function checkPieces(value: unknown, out: LevelSpecViolation[]): void {
  const pieces = asList(value);
  if (pieces === null || pieces.length === 0) {
    out.push({
      field: 'spec.pieces',
      issue: 'must be a non-empty array of piece ids',
    });
    return;
  }
  pieces.forEach((piece, index) => {
    if (typeof piece !== 'string' || !FIT_SPEC_V1.pieceIdFormat.test(piece)) {
      out.push({
        field: `spec.pieces[${index}]`,
        issue: `must be a piece id like p3-01 (${FIT_SPEC_V1.pieceIdFormat.source})`,
      });
    }
  });
}

/** Rule 4: two positive integers, `threeStars` above `twoStars`. */
function checkThresholds(value: unknown, out: LevelSpecViolation[]): void {
  if (!isRecord(value)) {
    out.push({ field: 'spec.starThresholds', issue: 'must be an object' });
    return;
  }
  out.push(...exactKeys(value, THRESHOLD_KEYS, 'spec.starThresholds'));
  const { twoStars, threeStars } = value;
  const twoValid = isPositiveInteger(twoStars);
  const threeValid = isPositiveInteger(threeStars);
  const issue = 'must be a positive integer';
  if ('twoStars' in value && !twoValid) {
    out.push({ field: 'spec.starThresholds.twoStars', issue });
  }
  if ('threeStars' in value && !threeValid) {
    out.push({ field: 'spec.starThresholds.threeStars', issue });
  }
  if (twoValid && threeValid && Number(threeStars) <= Number(twoStars)) {
    out.push({
      field: 'spec.starThresholds.threeStars',
      issue: 'must be greater than twoStars',
    });
  }
}

function isPositiveInteger(value: unknown): boolean {
  return Number.isSafeInteger(value) && Number(value) > 0;
}
