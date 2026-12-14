import { HealthE2eTestAPI } from './builders/health-e2e/health-e2e-test-api';

describe('GET /api/v1/health (e2e)', () => {
  let api: HealthE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_200_with_database_ok_when_database_is_up', async () => {
    // Given
    api = new HealthE2eTestAPI();

    // When
    await api.whenHealthIsRequested();

    // Then
    api.thenTheApiReportsHealthy();
  });

  it('should_return_503_with_database_down_when_database_is_unreachable', async () => {
    // Given
    api = new HealthE2eTestAPI().givenAnUnreachableDatabase();

    // When
    await api.whenHealthIsRequested();

    // Then
    api.thenTheApiReportsDatabaseDown();
  });
});
