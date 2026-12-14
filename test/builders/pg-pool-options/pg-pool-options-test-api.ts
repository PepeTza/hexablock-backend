import {
  pgPoolOptions,
  type PgPoolOptions,
} from '../../../src/frameworks/prisma/pg-pool-options';

const DATABASE_URL =
  'postgresql://hexablock:hexablock@localhost:5433/hexablock';

export class PgPoolOptionsTestAPI {
  private timeout = 5000;
  private result: PgPoolOptions | undefined;
  private error: unknown;

  givenTheDatabaseConnectTimeout(timeout: number): this {
    this.timeout = timeout;
    return this;
  }

  whenThePoolOptionsAreBuilt(): this {
    try {
      this.result = pgPoolOptions(DATABASE_URL, this.timeout);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  thenThePoolOptionsUseTheDatabaseAndTimeout(expectedTimeout: number): this {
    expect(this.error).toBeUndefined();
    expect(this.result).toEqual({
      connectionString: DATABASE_URL,
      connectionTimeoutMillis: expectedTimeout,
    });
    return this;
  }
}
