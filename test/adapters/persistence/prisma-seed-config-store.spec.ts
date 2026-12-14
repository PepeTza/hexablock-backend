import { PrismaSeedConfigStoreTestAPI } from '../../builders/seed-settings/prisma-seed-config-store-test-api';

describe('PrismaSeedConfigStore rows', () => {
  it('should_read_the_fixed_seed_when_the_row_has_a_value', () => {
    // Given
    const api = new PrismaSeedConfigStoreTestAPI().givenAFixedSeed(42);

    // When
    api.whenTheRowIsRead();

    // Then
    api.thenTheFixedSeedIs(42);
  });

  it('should_refuse_the_row_when_the_fixed_seed_has_no_value', () => {
    // Given
    const api = new PrismaSeedConfigStoreTestAPI().givenAFixedSeed(null);

    // When
    api.whenTheRowIsRead();

    // Then
    api.thenTheRowIsRefused();
  });
});
