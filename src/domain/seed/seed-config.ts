import { fail, ok, type Result } from '../shared/result';

/** How a game or a Hexa Sort level picks its seed (RN-05). */
export const SEED_MODES = ['fixed', 'random'] as const;
export type SeedMode = (typeof SEED_MODES)[number];

/**
 * Largest seed: the client's seeded random works on unsigned 32-bit
 * integers, so a larger value would silently play another seed
 * (api-contracts §7).
 */
export const MAX_SEED_VALUE = 0xffff_ffff;

/**
 * Value Object: how a game or level picks its seed (RN-05), a fixed value
 * or a new random seed each game. It cannot exist in an invalid state: the
 * only ways to get one check the rule (#102). The fields are private so a
 * plain object of the same shape does not type-check as a `SeedConfig`.
 */
export class SeedConfig {
  private constructor(
    private readonly _mode: SeedMode,
    private readonly _value: number | null,
  ) {}

  get mode(): SeedMode {
    return this._mode;
  }

  /** The fixed seed; `null` in `random` mode. */
  get value(): number | null {
    return this._value;
  }

  /** A new random seed each game. */
  static random(): SeedConfig {
    return new SeedConfig('random', null);
  }

  /**
   * Checks input from outside (a request): `fixed` needs an integer from 0
   * to MAX_SEED_VALUE, and `random` takes no value. The failure names the
   * broken rule.
   */
  static parse(mode: unknown, value: unknown): Result<SeedConfig> {
    if (mode === 'random') {
      return value === undefined
        ? ok(SeedConfig.random())
        : fail('value must be absent when mode is random');
    }
    if (mode === 'fixed') {
      return typeof value === 'number' &&
        Number.isSafeInteger(value) &&
        value >= 0 &&
        value <= MAX_SEED_VALUE
        ? ok(new SeedConfig('fixed', value))
        : fail(
            `value must be an integer from 0 to ${MAX_SEED_VALUE} when mode is fixed`,
          );
    }
    return fail(`mode must be one of ${SEED_MODES.join(', ')}`);
  }

  /**
   * For trusted input (stored data, a checked request): a broken rule there
   * is a bug or corrupt data, so it throws. Input from outside goes through
   * `parse`.
   */
  static create(mode: unknown, value: unknown): SeedConfig {
    const config = SeedConfig.parse(mode, value);
    if (!config.ok) {
      throw new Error(config.error);
    }
    return config.value;
  }

  equals(other: SeedConfig): boolean {
    return this.mode === other.mode && this.value === other.value;
  }
}
