import type { PublishedLevel } from '../../../src/application/ports/level-catalog';
import type { PublishLevelInput } from '../../../src/application/use-cases/publish-level.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import { SeedConfig } from '../../../src/domain/seed/seed-config';
import { ADMIN_ACTION_AT, ADMIN_ID } from '../fakes/admin-fixtures';

/** The top-level fields of a Hexa Sort spec v1 (api-contracts §6). */
export type SortSpecField =
  'radius' | 'blocked' | 'initialStacks' | 'colors' | 'tray' | 'goals';

/** A cell as the admin writes it in the JSON spec. */
export type Cell = { q: number; r: number };

/** Radius of the board of the spec v1 contract example. */
const BOARD_RADIUS = 2;

/** What `build` assembles, named by the shape it returns. */
type BuildData =
  | { readonly kind: 'input'; readonly change: Partial<PublishLevelInput> }
  | {
      readonly kind: 'spec';
      readonly change: Record<string, unknown>;
      readonly removed: readonly SortSpecField[];
    }
  | { readonly kind: 'boardCells'; readonly radius: number }
  | {
      readonly kind: 'publishedLevel';
      readonly gameId: GameId;
      readonly order: number;
    };

/**
 * Object Mother: a Hexa Sort level as the admin sends it and levels as the
 * catalog stores them, so a new field changes only this file.
 *
 * Escape hatch: the spec validator exists to reject malformed JSON, so
 * `aSpecWith` deliberately accepts any value for any key and can drop
 * required fields. `build` therefore does not refuse an invalid spec; it
 * only refuses removing a field the spec does not have, which would be a
 * mistake in the test itself.
 */
export class SortLevelSpecMother {
  /** A valid Hexa Sort publish request, with the fields a test changes. */
  static input(change: Partial<PublishLevelInput> = {}): PublishLevelInput {
    return SortLevelSpecMother.build({ kind: 'input', change });
  }

  /**
   * The Hexa Sort spec v1 example of `api-contracts.md` §6, which is valid.
   * The client's Pact contract carries the same example.
   */
  static contractExample(): Record<string, unknown> {
    return SortLevelSpecMother.build({ kind: 'spec', change: {}, removed: [] });
  }

  /**
   * The contract example with some fields replaced or added (`change`) and
   * some fields deleted (`removed`), valid or not.
   */
  static aSpecWith(
    change: Record<string, unknown>,
    removed: readonly SortSpecField[] = [],
  ): Record<string, unknown> {
    return SortLevelSpecMother.build({ kind: 'spec', change, removed });
  }

  /** Every cell of the radius-2 board of the spec v1 (19 cells), centre included. */
  static everyBoardCell(): Cell[] {
    return SortLevelSpecMother.build({
      kind: 'boardCells',
      radius: BOARD_RADIUS,
    });
  }

  /** A level of any game already in the catalog, identified as `<gameId>-<order>`. */
  static publishedLevel(gameId: GameId, order: number): PublishedLevel {
    return SortLevelSpecMother.build({ kind: 'publishedLevel', gameId, order });
  }

  /** The only assembler. */
  private static build(
    data: Extract<BuildData, { kind: 'input' }>,
  ): PublishLevelInput;
  private static build(
    data: Extract<BuildData, { kind: 'spec' }>,
  ): Record<string, unknown>;
  private static build(
    data: Extract<BuildData, { kind: 'boardCells' }>,
  ): Cell[];
  private static build(
    data: Extract<BuildData, { kind: 'publishedLevel' }>,
  ): PublishedLevel;
  private static build(
    data: BuildData,
  ): PublishLevelInput | Record<string, unknown> | Cell[] | PublishedLevel {
    switch (data.kind) {
      case 'input':
        return {
          publishedBy: ADMIN_ID,
          gameId: 'hexa-sort',
          schemaVersion: 1,
          spec: { goals: 5 },
          seedConfig: SeedConfig.random(),
          ...data.change,
        };
      case 'spec': {
        const spec: Record<string, unknown> = {
          radius: BOARD_RADIUS,
          blocked: [{ q: 0, r: 0 }],
          initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
          colors: 4,
          tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
          goals: 5,
          ...data.change,
        };
        for (const field of data.removed) {
          if (!(field in spec)) {
            throw new Error(`The spec has no field ${field} to remove`);
          }
          delete spec[field];
        }
        return spec;
      }
      case 'boardCells': {
        const cells: Cell[] = [];
        for (let q = -data.radius; q <= data.radius; q++) {
          for (let r = -data.radius; r <= data.radius; r++) {
            if (Math.abs(q + r) <= data.radius) {
              cells.push({ q, r });
            }
          }
        }
        return cells;
      }
      case 'publishedLevel':
        return {
          id: `${data.gameId}-${data.order}`,
          gameId: data.gameId,
          order: data.order,
          schemaVersion: 1,
          spec: {},
          publishedAt: ADMIN_ACTION_AT,
        };
    }
  }
}
