import { HealthCheckTestAPI } from '../../builders/health-check/health-check-test-api';

describe('CheckHealthUseCase', () => {
  it('should_report_database_ok_when_the_probe_is_reachable', async () => {
    // Given
    const api = new HealthCheckTestAPI().givenTheDatabaseIsReachable(true);

    // When
    await api.whenTheHealthIsChecked();

    // Then
    api.thenTheDatabaseStatusIs('ok');
  });

  it('should_report_database_down_when_the_probe_is_unreachable', async () => {
    // Given
    const api = new HealthCheckTestAPI().givenTheDatabaseIsReachable(false);

    // When
    await api.whenTheHealthIsChecked();

    // Then
    api.thenTheDatabaseStatusIs('down');
  });
});
