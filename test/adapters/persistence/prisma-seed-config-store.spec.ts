import { toStored } from '../../../src/adapters/persistence/prisma-seed-config-store';
import {
  SeedConfigMother,
  SeedConfigRowMother,
} from '../../builders/seed-config-test-builder';

describe('PrismaSeedConfigStore rows', () => {
  it('should_read_the_fixed_seed_when_the_row_is_fixed_with_a_value', () => {
    // Given
    const row = SeedConfigRowMother.of('fixed', 42n);

    // When
    const stored = toStored(row);

    // Then
    expect(stored.config).toEqual(SeedConfigMother.fixed(42));
  });

  it('should_refuse_the_row_when_it_is_fixed_without_a_value', () => {
    // Given: corrupt data the database does not forbid (no CHECK constraint)
    const row = SeedConfigRowMother.of('fixed', null);

    // When
    const read = () => toStored(row);

    // Then
    expect(read).toThrow(
      'value must be an integer from 0 to 4294967295 when mode is fixed',
    );
  });
});
