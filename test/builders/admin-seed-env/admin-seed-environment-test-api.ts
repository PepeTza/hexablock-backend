import {
  readAdminSeedEnv,
  type AdminSeedEnv,
} from '../../../src/frameworks/seed/admin-seed-env';
import {
  AdminSeedEnvironmentMother,
  SEED_ADMIN_PASSWORD,
  SEED_ADMIN_USERNAME,
  SEED_DATABASE_URL,
  type RequiredSeedVariable,
} from './admin-seed-environment-mother';

export class AdminSeedEnvironmentTestAPI {
  private overrides: Partial<
    Record<
      RequiredSeedVariable | 'DATABASE_CONNECT_TIMEOUT_MS',
      string | undefined
    >
  > = {};
  private result: AdminSeedEnv | undefined;
  private error: unknown;

  givenAllRequiredVariables(): this {
    this.overrides = {};
    return this;
  }

  givenTheConnectTimeout(value: string): this {
    this.overrides.DATABASE_CONNECT_TIMEOUT_MS = value;
    return this;
  }

  givenTheRequiredVariable(
    name: RequiredSeedVariable,
    value: string | undefined,
  ): this {
    this.overrides[name] = value;
    return this;
  }

  whenTheSeedEnvironmentIsRead(): this {
    try {
      this.result = readAdminSeedEnv(
        AdminSeedEnvironmentMother.withRequiredValues(this.overrides),
      );
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  thenTheDatabaseAndCredentialsAreRead(): this {
    expect(this.result).toEqual({
      databaseUrl: SEED_DATABASE_URL,
      databaseConnectTimeoutMs: 5000,
      credentials: {
        username: SEED_ADMIN_USERNAME,
        password: SEED_ADMIN_PASSWORD,
      },
    });
    return this;
  }

  thenTheConnectTimeoutIs(expected: number): this {
    expect(this.result?.databaseConnectTimeoutMs).toBe(expected);
    return this;
  }

  thenTheConnectTimeoutIsRejected(): this {
    expect(this.error).toBeInstanceOf(Error);
    expect(this.error).toHaveProperty(
      'message',
      'DATABASE_CONNECT_TIMEOUT_MS must be an integer between 1000 and 60000',
    );
    return this;
  }

  thenTheRequiredVariableIsNamed(name: RequiredSeedVariable): this {
    expect(this.error).toBeInstanceOf(Error);
    expect(this.error).toHaveProperty(
      'message',
      `${name} is required to seed the first admin`,
    );
    return this;
  }
}
