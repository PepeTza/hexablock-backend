import type { Credentials } from '../../application/use-cases/credentials';

/**
 * Reads the first admin's credentials (decision 14). They are hosting
 * secrets read only by the seed script, not part of the API's
 * `Environment`: the API must start without them.
 */
export function readAdminSeedEnv(
  env: Readonly<Record<string, string | undefined>>,
): Credentials {
  return {
    username: required(env, 'ADMIN_USERNAME'),
    password: required(env, 'ADMIN_PASSWORD'),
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
