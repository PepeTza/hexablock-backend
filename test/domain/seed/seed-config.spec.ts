import {
  MAX_SEED_VALUE,
  SeedConfig,
} from '../../../src/domain/seed/seed-config';

function issueOf(mode: unknown, value: unknown): string | null {
  const config = SeedConfig.parse(mode, value);
  return config.ok ? null : config.error;
}

describe('SeedConfig', () => {
  it.each([0, 42, MAX_SEED_VALUE])(
    'should_accept_a_fixed_seed_when_the_value_is_%s',
    (value) => {
      // When
      const config = SeedConfig.parse('fixed', value);

      // Then
      expect(config.ok && config.value).toEqual({ mode: 'fixed', value });
    },
  );

  it('should_accept_a_random_seed_when_it_has_no_value', () => {
    // When
    const config = SeedConfig.parse('random', undefined);

    // Then
    expect(config.ok && config.value.equals(SeedConfig.random())).toBe(true);
  });

  it.each([
    ['missing', undefined],
    ['negative', -1],
    ['above 32 bits', MAX_SEED_VALUE + 1],
    ['a decimal', 1.5],
  ])('should_reject_a_fixed_seed_when_the_value_is_%s', (_case, value) => {
    // When / Then
    expect(issueOf('fixed', value)).toBe(
      'value must be an integer from 0 to 4294967295 when mode is fixed',
    );
  });

  it('should_reject_a_random_seed_when_it_has_a_value', () => {
    // When / Then
    expect(issueOf('random', 7)).toBe(
      'value must be absent when mode is random',
    );
  });

  it('should_reject_the_config_when_the_mode_is_unknown', () => {
    // When / Then
    expect(issueOf('daily', undefined)).toBe(
      'mode must be one of fixed, random',
    );
  });

  it('should_refuse_a_fixed_seed_when_the_value_is_out_of_range', () => {
    // When: trusted input that breaks the rule is a bug, never a config.
    const act = () => SeedConfig.create('fixed', -1);

    // Then
    expect(act).toThrow(
      'value must be an integer from 0 to 4294967295 when mode is fixed',
    );
  });
});
