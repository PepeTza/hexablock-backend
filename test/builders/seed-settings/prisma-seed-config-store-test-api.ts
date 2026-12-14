import { toStored } from '../../../src/adapters/persistence/prisma-seed-config-store';
import type { StoredSeedConfig } from '../../../src/application/ports/seed-config-store';
import { SeedConfigMother } from './seed-config-mother';
import { SeedConfigRowMother } from './seed-config-row-mother';

/** Testing API for converting a stored row into its seed configuration. */
export class PrismaSeedConfigStoreTestAPI {
  private value: number | null = null;
  private stored: StoredSeedConfig | undefined;
  private error: unknown;

  givenAFixedSeed(value: number | null): this {
    this.value = value;
    return this;
  }

  whenTheRowIsRead(): this {
    const row =
      this.value === null
        ? SeedConfigRowMother.missingFixedValue()
        : SeedConfigRowMother.fixed(this.value);
    try {
      this.stored = toStored(row);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenTheFixedSeedIs(value: number): this {
    expect(this.error).toBeUndefined();
    expect(this.stored?.config).toEqual(SeedConfigMother.fixed(value));
    return this;
  }

  thenTheRowIsRefused(): this {
    expect(this.stored).toBeUndefined();
    expect(this.error).toBeInstanceOf(Error);
    expect(this.error).toHaveProperty(
      'message',
      'value must be an integer from 0 to 4294967295 when mode is fixed',
    );
    return this;
  }
}
