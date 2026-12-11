import type { BoardConfig as BoardConfigRow } from '@prisma/client';

/** When the admin saved every row of this Mother. */
export const A_ROW_SAVED_AT = new Date('2026-12-10T10:00:00.000Z');

/** Primitive overrides for a stored row actor. */
export interface BoardConfigRowOverrides {
  readonly radius?: number;
}

/**
 * Object Mother: rows of the `board_configs` table (#47). The radius may be
 * out of range on purpose: the database has no CHECK constraint, so corrupt
 * data is what the store must refuse.
 */
export class BoardConfigRowMother {
  /** The Hexa Merge row, saved by the admin with radius 3. */
  static aMergeRow(overrides: BoardConfigRowOverrides = {}): BoardConfigRow {
    return BoardConfigRowMother.build({ radius: 3, ...overrides });
  }

  /** The only assembler; ids and dates never matter to the store's reading. */
  private static build(data: { radius: number }): BoardConfigRow {
    return {
      id: 'b0a40000-0000-4000-8000-000000000001',
      gameId: 'hexa_merge',
      radius: data.radius,
      updatedAt: A_ROW_SAVED_AT,
      updatedBy: '7f1c0000-0000-4000-8000-000000000001',
    };
  }
}
