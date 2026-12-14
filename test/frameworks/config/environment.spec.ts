import { EnvironmentTestAPI } from '../../builders/environment/environment-test-api';

describe('validateEnvironment', () => {
  it('should_return_typed_environment_when_all_variables_are_valid', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable('PORT', '8080');

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheEnvironmentMatchesTheCompleteConfiguration();
  });

  it('should_keep_the_original_secret_when_32_characters_are_surrounded_by_whitespace', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'JWT_SECRET',
      `  ${'s'.repeat(32)}\n`,
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheJwtSecretKeepsItsWhitespace();
  });

  it('should_trust_no_proxy_when_trust_proxy_hops_is_omitted', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariableIsOmitted(
      'TRUST_PROXY_HOPS',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheTrustedProxyHopsAre(0);
  });

  it('should_trust_no_proxy_when_trust_proxy_hops_is_empty', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'TRUST_PROXY_HOPS',
      '',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheTrustedProxyHopsAre(0);
  });

  it('should_read_trust_proxy_hops_when_it_is_set', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'TRUST_PROXY_HOPS',
      '1',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheTrustedProxyHopsAre(1);
  });

  it.each([
    ['a_boolean', 'true'],
    ['only_whitespace', ' '],
    ['negative', '-1'],
    ['above_the_limit', '6'],
    ['fractional', '1.5'],
    ['written_as_a_decimal', '1.0'],
    ['hexadecimal', '0x1'],
    ['surrounded_by_whitespace', ' 1 '],
  ] as const)(
    'should_reject_trust_proxy_hops_when_the_value_is_%s',
    (_condition, value) => {
      // Given
      const api = new EnvironmentTestAPI().givenTheVariable(
        'TRUST_PROXY_HOPS',
        value,
      );

      // When
      api.whenTheEnvironmentIsValidated();

      // Then
      api.thenTheTrustedProxyHopsAreRejected();
    },
  );

  it('should_accept_five_trusted_proxy_hops_when_the_value_reaches_the_limit', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'TRUST_PROXY_HOPS',
      '5',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheTrustedProxyHopsAre(5);
  });

  it('should_name_the_database_variable_when_it_is_missing', () => {
    // Given
    const api = new EnvironmentTestAPI().givenOnlyThePort('8080');

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenValidationFailsWith('DATABASE_URL is required');
  });

  it('should_reject_the_database_url_when_it_is_not_a_postgres_url', () => {
    // Given
    const api = new EnvironmentTestAPI().givenOnlyTheDatabaseAndVariable(
      'DATABASE_URL',
      'mysql://localhost:3306/hexablock',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenValidationFailsWith('DATABASE_URL must be a postgresql:// URL');
  });

  it('should_use_port_3000_when_port_is_omitted', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariableIsOmitted('PORT');

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenThePortIs(3000);
  });

  it('should_reject_the_port_when_it_is_not_a_number', () => {
    // Given
    const api = new EnvironmentTestAPI().givenOnlyTheDatabaseAndVariable(
      'PORT',
      'abc',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenValidationFailsWith('PORT must be an integer between 1 and 65535');
  });

  it('should_list_every_problem_when_several_variables_are_invalid', () => {
    // Given
    const api = new EnvironmentTestAPI().givenOnlyThePort('0');

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenValidationReportsAllInvalidVariables();
  });

  it('should_default_node_env_to_development_when_it_is_omitted', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariableIsOmitted('NODE_ENV');

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheNodeEnvironmentIs('development');
  });

  it('should_read_node_env_when_it_is_production', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'NODE_ENV',
      'production',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheNodeEnvironmentIs('production');
  });

  it('should_reject_node_env_when_it_is_unknown', () => {
    // Given
    const api = new EnvironmentTestAPI().givenOnlyTheDatabaseAndVariable(
      'NODE_ENV',
      'prod',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenValidationFailsWith(
      'NODE_ENV must be one of development, test, production',
    );
  });

  it.each([
    ['missing', undefined, 'JWT_SECRET is required'],
    ['empty', '', 'JWT_SECRET is required'],
    [
      'shorter_than_32',
      'only-31-characters-long-secret!',
      'JWT_SECRET must be at least 32 characters',
    ],
    [
      'only_whitespace',
      ' '.repeat(40),
      'JWT_SECRET must be at least 32 characters',
    ],
    [
      'padded_with_whitespace',
      `${'s'.repeat(30)}${' '.repeat(2)}`,
      'JWT_SECRET must be at least 32 characters',
    ],
  ] as const)(
    'should_reject_the_environment_when_the_jwt_secret_is_%s',
    (_condition, secret, message) => {
      // Given
      const api = new EnvironmentTestAPI().givenTheVariable(
        'JWT_SECRET',
        secret,
      );

      // When
      api.whenTheEnvironmentIsValidated();

      // Then
      api.thenValidationFailsWith(message);
    },
  );

  it.each([
    ['omitted', undefined],
    ['empty', ''],
  ] as const)(
    'should_allow_no_cors_origins_when_the_setting_is_%s',
    (_condition, value) => {
      // Given
      const api = new EnvironmentTestAPI().givenTheVariable(
        'CORS_ORIGINS',
        value,
      );

      // When
      api.whenTheEnvironmentIsValidated();

      // Then
      api.thenTheCorsOriginsAre([]);
    },
  );

  it('should_read_trimmed_cors_origins_when_the_setting_is_a_comma_list', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'CORS_ORIGINS',
      ' http://localhost:5173 , https://panel.example.com ',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheCorsOriginsAre([
      'http://localhost:5173',
      'https://panel.example.com',
    ]);
  });

  it.each([
    ['a_wildcard', '*'],
    ['a_path', 'http://localhost:5173/admin'],
    ['a_trailing_slash', 'http://localhost:5173/'],
    ['a_non_http_scheme', 'ftp://localhost:5173'],
    ['a_value_that_is_not_a_url', 'localhost:5173'],
    ['an_empty_entry', 'http://localhost:5173,,https://panel.example.com'],
  ] as const)(
    'should_reject_cors_origins_when_the_list_has_%s',
    (_condition, value) => {
      // Given
      const api = new EnvironmentTestAPI().givenTheVariable(
        'CORS_ORIGINS',
        value,
      );

      // When
      api.whenTheEnvironmentIsValidated();

      // Then
      api.thenTheCorsOriginsAreRejected();
    },
  );

  it('should_use_the_default_connect_timeout_when_it_is_omitted', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariableIsOmitted(
      'DATABASE_CONNECT_TIMEOUT_MS',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheDatabaseConnectTimeoutIs(5000);
  });

  it('should_read_the_connect_timeout_when_it_is_valid', () => {
    // Given
    const api = new EnvironmentTestAPI().givenTheVariable(
      'DATABASE_CONNECT_TIMEOUT_MS',
      '8000',
    );

    // When
    api.whenTheEnvironmentIsValidated();

    // Then
    api.thenTheDatabaseConnectTimeoutIs(8000);
  });

  it.each([
    ['not_a_number', 'abc'],
    ['below_the_minimum', '999'],
    ['above_the_maximum', '60001'],
    ['a_fraction', '1500.5'],
  ] as const)(
    'should_reject_the_connect_timeout_when_it_is_%s',
    (_condition, value) => {
      // Given
      const api = new EnvironmentTestAPI().givenTheVariable(
        'DATABASE_CONNECT_TIMEOUT_MS',
        value,
      );

      // When
      api.whenTheEnvironmentIsValidated();

      // Then
      api.thenTheDatabaseConnectTimeoutIsRejected();
    },
  );
});
