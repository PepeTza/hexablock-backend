/**
 * The options this API sets on the `pg` pool. A subset of `pg`'s
 * `PoolConfig`, written here so the API does not import `pg`, which it only
 * gets through `@prisma/adapter-pg`.
 */
export interface PgPoolOptions {
  readonly connectionString: string;
  readonly connectionTimeoutMillis: number;
}

/**
 * The `pg` pool options of every Prisma client (the API and the admin seed
 * script, #130). `connectionTimeoutMillis` bounds both opening a connection
 * and waiting for a free one in the pool; its default, `0`, waits forever, so
 * an unreachable database would hang every query instead of failing.
 * Source: node-postgres docs, "pg.Pool": https://node-postgres.com/apis/pool
 */
export function pgPoolOptions(
  databaseUrl: string,
  connectTimeoutMs: number,
): PgPoolOptions {
  return {
    connectionString: databaseUrl,
    connectionTimeoutMillis: connectTimeoutMs,
  };
}
