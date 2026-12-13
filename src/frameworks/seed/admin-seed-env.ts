import type { Credentials } from '../../application/use-cases/credentials';
import { readDatabaseConnectTimeout } from '../config/environment';

/** What the seed script needs from its environment. */
export interface AdminSeedEnv {
  readonly databaseUrl: string;
  /** The same limit as the API's (#130), so the seed fails instead of hanging. */
  readonly databaseConnectTimeoutMs: number;
  readonly credentials: Credentials;
}

/**
 * Reads the database and the first admin's credentials (decision 14). The
 * admin variables are hosting secrets read only by the seed script, not
 * part of the API's `Environment`: the API must start without them.
 */
export function readAdminSeedEnv(
  env: Readonly<Record<string, string | undefined>>,
): AdminSeedEnv {
  const problems: string[] = [];
  const databaseConnectTimeoutMs = readDatabaseConnectTimeout(
    env.DATABASE_CONNECT_TIMEOUT_MS,
    problems,
  );
  if (problems.length > 0) throw new Error(problems.join('; '));
  return {
    databaseUrl: required(env, 'DATABASE_URL'),
    databaseConnectTimeoutMs,
    credentials: {
      username: required(env, 'ADMIN_USERNAME'),
      password: required(env, 'ADMIN_PASSWORD'),
    },
  };
}

function required(
  env: Readonly<Record<string, string | undefined>>,
  name: string,
): string {
  const value = env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is required to seed the first admin`);
  }
  return value;
}
