import { SeedConfig } from '../../../src/domain/seed/seed-config';

/** Object Mother for valid seed configurations shared by both seed use cases. */
export class SeedConfigMother {
  static fixed(value = 42): SeedConfig {
    return SeedConfigMother.build('fixed', value);
  }

  static random(): SeedConfig {
    return SeedConfigMother.build('random', undefined);
  }

  private static build(
    mode: 'fixed' | 'random',
    value: number | undefined,
  ): SeedConfig {
    return SeedConfig.create(mode, value);
  }
}
