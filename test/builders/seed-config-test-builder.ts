import type { SeedConfig as SeedConfigRow } from '@prisma/client';
import type { SeedMode } from '../../src/domain/seed/seed-config';
import { ADMIN_ACTION_AT, ADMIN_ID } from './fakes/admin-fixtures';

export { SeedConfigMother } from './seed-settings/seed-config-mother';

/** Object Mother: rows of the `seed_configs` table, as Prisma returns them. */
export class SeedConfigRowMother {
  /** A game-wide row saved by the admin at `ADMIN_ACTION_AT`. */
  static of(mode: SeedMode, value: bigint | null): SeedConfigRow {
    return {
      id: '5eed0000-0000-4000-8000-000000000001',
      gameId: 'hexa_lines',
      levelId: null,
      mode,
      value,
      updatedAt: ADMIN_ACTION_AT,
      updatedBy: ADMIN_ID,
    };
  }
}
