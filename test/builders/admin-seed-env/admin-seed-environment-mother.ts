export const SEED_DATABASE_URL =
  'postgresql://hexablock:hexablock@localhost:5433/hexablock';
export const SEED_ADMIN_USERNAME = 'kenneth';
export const SEED_ADMIN_PASSWORD = 's3cretPass';

export type RequiredSeedVariable =
  'DATABASE_URL' | 'ADMIN_USERNAME' | 'ADMIN_PASSWORD';
type SeedVariables = Partial<
  Record<
    RequiredSeedVariable | 'DATABASE_CONNECT_TIMEOUT_MS',
    string | undefined
  >
>;

/** Object Mother for the seed script's raw environment, including invalid input. */
export class AdminSeedEnvironmentMother {
  static withRequiredValues(overrides: SeedVariables = {}): SeedVariables {
    return AdminSeedEnvironmentMother.build(overrides);
  }

  private static build(overrides: SeedVariables): SeedVariables {
    return {
      DATABASE_URL: SEED_DATABASE_URL,
      ADMIN_USERNAME: SEED_ADMIN_USERNAME,
      ADMIN_PASSWORD: SEED_ADMIN_PASSWORD,
      ...overrides,
    };
  }
}
