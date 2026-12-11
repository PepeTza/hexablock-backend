import { FitSpecV1Validator } from '../../../src/domain/level/fit-spec-v1-validator';
import type { LevelSpecViolation } from '../../../src/domain/level/level-spec-validator';
import { FitLevelSpecMother, type FitSpecField } from './fit-level-spec-mother';

/**
 * Testing API: the format checks of a Hexa Fit spec v1 (api-contracts §6,
 * rules 1-4). `given` starts from the contract example and records what the
 * test breaks; `when` validates it; `then` reads the violations.
 *
 * Escape hatch: the validator must reject malformed input, so besides
 * changing (`givenTheSpecWith`) or deleting (`givenTheFieldRemoved`) fields,
 * `givenARawSpec` sends any value at all (an array, a string) in place of
 * the spec object.
 */
export class FitSpecValidatorTestAPI {
  private change: Record<string, unknown> = {};
  private readonly removed: FitSpecField[] = [];
  private raw: { readonly value: unknown } | null = null;
  private violations: readonly LevelSpecViolation[] | null = null;

  // GIVEN
  givenTheContractExample(): this {
    this.change = {};
    this.removed.length = 0;
    this.raw = null;
    return this;
  }

  givenTheSpecWith(change: Record<string, unknown>): this {
    this.change = { ...this.change, ...change };
    return this;
  }

  givenTheFieldRemoved(field: FitSpecField): this {
    this.removed.push(field);
    return this;
  }

  givenARawSpec(value: unknown): this {
    this.raw = { value };
    return this;
  }

  // WHEN
  whenTheSpecIsValidated(): this {
    const spec =
      this.raw === null
        ? FitLevelSpecMother.aSpecWith(this.change, this.removed)
        : this.raw.value;
    this.violations = new FitSpecV1Validator().validate(spec);
    return this;
  }

  // THEN
  thenItIsAccepted(): this {
    expect(this.result()).toEqual([]);
    return this;
  }

  /** Exactly these violations, with their messages, in this order. */
  thenItIsRejectedWith(...expected: LevelSpecViolation[]): this {
    expect(this.result()).toEqual(expected);
    return this;
  }

  /** At least these violations, with their messages, in any order. */
  thenItIsRejectedIncluding(...expected: LevelSpecViolation[]): this {
    expect(this.result()).toEqual(expect.arrayContaining(expected));
    return this;
  }

  /** Exactly these fields are reported, in this order. */
  thenTheRejectedFieldsAre(...fields: string[]): this {
    expect(this.result().map((violation) => violation.field)).toEqual(fields);
    return this;
  }

  private result(): readonly LevelSpecViolation[] {
    if (this.violations === null) {
      throw new Error('call whenTheSpecIsValidated first');
    }
    return this.violations;
  }
}
