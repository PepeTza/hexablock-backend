import { BoardConfig } from '../board/board-config';
import { asList, isRecord } from './json-shape';

/**
 * The free cells of a Hexa Sort level: the hexagon of its `radius` minus its
 * `blocked` cells, which can never hold a stack (api-contracts §6). They
 * bound the level's plausible scores (#47), so a bigger board needs only a
 * new spec. A blocked cell listed twice counts once. A spec stored without
 * the validator (by hand, or before it existed) may lack them, have a radius
 * outside the configurable boards (an integer from 2 to 6) or leave no free
 * cell: it counts as the standard board, the limit the server used before
 * #47, because refusing it would block every honest score of that level
 * (RN-43).
 */
export function sortBoardCells(spec: unknown): number {
  const standard = BoardConfig.standard().cells;
  const board = isRecord(spec) ? BoardConfig.parse(spec.radius) : null;
  const blocked = isRecord(spec) ? asList(spec.blocked) : null;
  if (board === null || !board.ok || blocked === null) {
    return standard;
  }
  const free = board.value.cells - distinctCount(blocked);
  return free >= 1 ? free : standard;
}

/** How many different values `list` holds, compared as JSON. */
function distinctCount(list: readonly unknown[]): number {
  return new Set(list.map((item) => JSON.stringify(item))).size;
}
