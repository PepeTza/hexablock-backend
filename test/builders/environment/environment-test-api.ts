import {
  validateEnvironment,
  type Environment,
} from '../../../src/frameworks/config/environment';
import {
  API_DATABASE_URL,
  API_JWT_SECRET,
  EnvironmentVariablesMother,
  type EnvironmentVariable,
} from './environment-variables-mother';

export class EnvironmentTestAPI {
  private defaults: 'required' | 'database' | 'none' = 'required';
  private overrides: Partial<Record<EnvironmentVariable, string | undefined>> =
    {};
  private omitted: EnvironmentVariable | undefined;
  private result: Environment | undefined;
  private error: unknown;

  givenTheVariable(name: EnvironmentVariable, value: string | undefined): this {
    this.overrides[name] = value;
    return this;
  }

  givenTheVariableIsOmitted(name: EnvironmentVariable): this {
    this.omitted = name;
    return this;
  }

  givenOnlyThePort(value: string): this {
    this.defaults = 'none';
    return this.givenTheVariable('PORT', value);
  }

  givenOnlyTheDatabaseAndVariable(
    name: EnvironmentVariable,
    value: string,
  ): this {
    this.defaults = 'database';
    return this.givenTheVariable(name, value);
  }

  whenTheEnvironmentIsValidated(): this {
    const variables =
      this.defaults === 'required'
        ? EnvironmentVariablesMother.withRequiredValues(this.overrides)
        : this.defaults === 'database'
          ? EnvironmentVariablesMother.withOnlyTheDatabaseUrl(this.overrides)
          : EnvironmentVariablesMother.withoutRequiredValues(this.overrides);
    if (this.omitted !== undefined) delete variables[this.omitted];
    try {
      this.result = validateEnvironment(variables);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  thenTheEnvironmentMatchesTheCompleteConfiguration(): this {
    expect(this.validated()).toEqual({
      databaseUrl: API_DATABASE_URL,
      port: 8080,
      nodeEnv: 'development',
      jwtSecret: API_JWT_SECRET,
      trustProxyHops: 0,
      corsOrigins: [],
      databaseConnectTimeoutMs: 5000,
    });
    return this;
  }

  thenTheJwtSecretKeepsItsWhitespace(): this {
    expect(this.validated().jwtSecret).toBe(this.overrides.JWT_SECRET);
    return this;
  }

  thenTheTrustedProxyHopsAre(expected: number): this {
    expect(this.validated().trustProxyHops).toBe(expected);
    return this;
  }

  thenThePortIs(expected: number): this {
    expect(this.validated().port).toBe(expected);
    return this;
  }

  thenTheNodeEnvironmentIs(expected: string): this {
    expect(this.validated().nodeEnv).toBe(expected);
    return this;
  }

  thenTheCorsOriginsAre(expected: readonly string[]): this {
    expect(this.validated().corsOrigins).toEqual(expected);
    return this;
  }

  thenTheDatabaseConnectTimeoutIs(expected: number): this {
    expect(this.validated().databaseConnectTimeoutMs).toBe(expected);
    return this;
  }

  thenValidationReportsAllInvalidVariables(): this {
    return this.thenValidationFailsWith(
      'Invalid environment: DATABASE_URL is required; PORT must be an integer between 1 and 65535; JWT_SECRET is required',
    );
  }

  thenTheTrustedProxyHopsAreRejected(): this {
    return this.thenValidationFailsWith(
      'TRUST_PROXY_HOPS must be an integer between 0 and 5',
    );
  }

  thenTheCorsOriginsAreRejected(): this {
    return this.thenValidationFailsWith(
      'CORS_ORIGINS must be a comma list of http(s)://host[:port] origins',
    );
  }

  thenTheDatabaseConnectTimeoutIsRejected(): this {
    return this.thenValidationFailsWith(
      'DATABASE_CONNECT_TIMEOUT_MS must be an integer between 1000 and 60000',
    );
  }

  thenValidationFailsWith(message: string): this {
    expect(this.error).toBeInstanceOf(Error);
    expect(this.error).toHaveProperty(
      'message',
      expect.stringContaining(message),
    );
    return this;
  }

  private validated(): Environment {
    if (this.result === undefined) {
      throw new Error('Expected a validated environment', {
        cause: this.error,
      });
    }
    return this.result;
  }
}
