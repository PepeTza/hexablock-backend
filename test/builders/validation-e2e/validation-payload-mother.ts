export interface ValidationPayload {
  username: string;
  score: number;
  [extra: string]: unknown;
}

/**
 * Object Mother for the request-validation E2E fixture payload. Can build
 * deliberately malformed payloads (short username, extra property) because
 * rejecting invalid bodies is what the validation pipe is tested for.
 */
export class ValidationPayloadMother {
  static aValidPayload(
    overrides: Partial<ValidationPayload> = {},
  ): ValidationPayload {
    return ValidationPayloadMother.build({
      username: 'kenneth',
      score: 5,
      ...overrides,
    });
  }

  static aPayloadWithShortUsername(): ValidationPayload {
    return ValidationPayloadMother.build({ username: 'ab', score: 5 });
  }

  static aPayloadWithUnknownField(
    field = 'role',
    value: unknown = 'admin',
  ): ValidationPayload {
    return ValidationPayloadMother.build({
      username: 'kenneth',
      score: 5,
      [field]: value,
    });
  }

  private static build(data: ValidationPayload): ValidationPayload {
    return { ...data };
  }
}
