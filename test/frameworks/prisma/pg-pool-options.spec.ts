import { PgPoolOptionsTestAPI } from '../../builders/pg-pool-options/pg-pool-options-test-api';

describe('pgPoolOptions', () => {
  it('should_set_the_connect_timeout_when_building_the_pool_options', () => {
    // Given
    const api = new PgPoolOptionsTestAPI().givenTheDatabaseConnectTimeout(5000);

    // When
    api.whenThePoolOptionsAreBuilt();

    // Then
    api.thenThePoolOptionsUseTheDatabaseAndTimeout(5000);
  });
});
