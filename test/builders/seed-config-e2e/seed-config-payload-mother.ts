export interface SeedConfigPayload {
  mode?: unknown;
  value?: unknown;
}

export const FIXED_SEED_RULE =
  'value must be an integer from 0 to 4294967295 when mode is fixed';
export const RANDOM_SEED_RULE = 'value must be absent when mode is random';

/**
 * Object Mother for Seed Config E2E request payloads. Can build deliberately
 * malformed bodies because rejecting invalid modes/values is tested at HTTP.
 */
export class SeedConfigPayloadMother {
  static aRandomPayload(): SeedConfigPayload {
    return SeedConfigPayloadMother.build({ mode: 'random' });
  }

  static aFixedPayload(value: number): SeedConfigPayload {
    return SeedConfigPayloadMother.build({ mode: 'fixed', value });
  }

  static aPayload(body: SeedConfigPayload): SeedConfigPayload {
    return SeedConfigPayloadMother.build(body);
  }

  private static build(data: SeedConfigPayload): SeedConfigPayload {
    return { ...data };
  }
}
