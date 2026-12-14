import type { SeedConfig as SeedConfigRow } from '@prisma/client';
import { ADMIN_ACTION_AT, ADMIN_ID } from '../fakes/admin-fixtures';
import { SeedConfigMother } from './seed-config-mother';

/** Object Mother for fixed seed rows, including the deliberately corrupt row. */
export class SeedConfigRowMother {
  static fixed(value = 42): SeedConfigRow {
    SeedConfigMother.fixed(value);
    return SeedConfigRowMother.build(BigInt(value));
  }

  static missingFixedValue(): SeedConfigRow {
    return SeedConfigRowMother.build(null);
  }

  private static build(value: bigint | null): SeedConfigRow {
    return {
      id: '5eed0000-0000-4000-8000-000000000001',
      gameId: 'hexa_lines',
      levelId: null,
      mode: 'fixed',
      value,
      updatedAt: new Date(ADMIN_ACTION_AT),
      updatedBy: ADMIN_ID,
    };
  }
}
