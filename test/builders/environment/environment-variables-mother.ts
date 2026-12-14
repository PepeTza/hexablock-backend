export const API_DATABASE_URL =
  'postgresql://hexablock:hexablock@localhost:5432/hexablock';
export const API_JWT_SECRET = 'a-test-secret-with-at-least-32-chars';

export type EnvironmentVariable =
  | 'DATABASE_URL'
  | 'JWT_SECRET'
  | 'PORT'
  | 'NODE_ENV'
  | 'TRUST_PROXY_HOPS'
  | 'CORS_ORIGINS'
  | 'DATABASE_CONNECT_TIMEOUT_MS';

type Variables = Partial<Record<EnvironmentVariable, string | undefined>>;

/** Object Mother for the raw variables passed to startup validation. */
export class EnvironmentVariablesMother {
  static withRequiredValues(overrides: Variables = {}): Variables {
    return EnvironmentVariablesMother.build(
      { DATABASE_URL: API_DATABASE_URL, JWT_SECRET: API_JWT_SECRET },
      overrides,
    );
  }

  static withOnlyTheDatabaseUrl(overrides: Variables = {}): Variables {
    return EnvironmentVariablesMother.build(
      { DATABASE_URL: API_DATABASE_URL },
      overrides,
    );
  }

  static withoutRequiredValues(overrides: Variables = {}): Variables {
    return EnvironmentVariablesMother.build({}, overrides);
  }

  private static build(defaults: Variables, overrides: Variables): Variables {
    // Raw input may intentionally violate the contract under test.
    return { ...defaults, ...overrides };
  }
}
