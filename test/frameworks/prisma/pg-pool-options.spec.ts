import { pgPoolOptions } from '../../../src/frameworks/prisma/pg-pool-options';

const DATABASE_URL =
  'postgresql://hexablock:hexablock@localhost:5433/hexablock';

describe('pgPoolOptions', () => {
  it('should_set_the_connect_timeout_when_building_the_pool_options', () => {
    // Act (#130): without a timeout, pg waits for a dead database forever.
    const options = pgPoolOptions(DATABASE_URL, 5000);

    // Assert
    expect(options).toEqual({
      connectionString: DATABASE_URL,
      connectionTimeoutMillis: 5000,
    });
  });
});
