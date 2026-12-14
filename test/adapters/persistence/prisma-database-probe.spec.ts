import { PrismaDatabaseProbeTestAPI } from '../../builders/prisma-database-probe/prisma-database-probe-test-api';

describe('PrismaDatabaseProbe', () => {
  it('should_return_true_when_the_query_succeeds', async () => {
    // Given
    const api = new PrismaDatabaseProbeTestAPI().givenTheQuery('succeeds');

    // When
    await api.whenTheDatabaseIsProbed();

    // Then
    api.thenTheDatabaseIsReachable(true);
  });

  it('should_return_false_when_the_query_fails', async () => {
    // Given
    const api = new PrismaDatabaseProbeTestAPI().givenTheQuery('fails');

    // When
    await api.whenTheDatabaseIsProbed();

    // Then
    api.thenTheDatabaseIsReachable(false);
  });

  it('should_return_false_when_the_query_exceeds_the_timeout', async () => {
    // Given
    const api = new PrismaDatabaseProbeTestAPI().givenTheQuery('times out');

    // When
    await api.whenTheDatabaseIsProbed();

    // Then
    api.thenTheDatabaseIsReachable(false);
  });
});
