import type { LevelSpecViolation } from '../../../src/domain/level/level-spec-validator';
import { SortSpecV1Validator } from '../../../src/domain/level/sort-spec-v1-validator';
import { SortLevelSpecMother } from './sort-level-spec-mother';

/** A cell as the admin writes it in the JSON spec. */
type Cell = { q: number; r: number };

/** The cell of the contract example's only stack, free on the board. */
const FREE_CELL: Cell = { q: 1, r: -1 };

/**
 * Testing API: the format checks of a Hexa Sort spec v1 (api-contracts §6).
 * `given` describes the spec the admin sends, starting from the valid
 * contract example of `SortLevelSpecMother`; `when` runs the validator;
 * `then` reads the violations it reports.
 *
 * Escape hatch: the validator exists to refuse malformed JSON, so a test must
 * be able to send what no typed actor allows (`tray: 'small'`, a number where
 * a stack should be, a missing key, a value that is not an object). For that,
 * `givenTheSpecWith(change)` overwrites fields with any value,
 * `givenTheFieldRemoved(name)` deletes a key and `givenARawSpec(value)` sends
 * any value as the whole spec. The spec is kept as `unknown` on purpose.
 */
export class SortSpecValidatorTestAPI {
  private spec: unknown = SortLevelSpecMother.contractExample();
  private violations: readonly LevelSpecViolation[] | null = null;

  // GIVEN
  givenTheContractExample(): this {
    this.spec = SortLevelSpecMother.contractExample();
    return this;
  }

  /** Overwrites (or adds) fields of the spec with any value, valid or not. */
  givenTheSpecWith(change: Record<string, unknown>): this {
    this.spec = { ...this.fields(), ...change };
    return this;
  }

  /** Deletes a key of the spec, so it is missing. */
  givenTheFieldRemoved(name: string): this {
    const fields = this.fields();
    delete fields[name];
    this.spec = fields;
    return this;
  }

  /** Sends any value as the whole spec, even one that is not an object. */
  givenARawSpec(value: unknown): this {
    this.spec = value;
    return this;
  }

  givenTheBlockedCells(cells: unknown[]): this {
    return this.givenTheSpecWith({ blocked: cells });
  }

  givenTheInitialStacks(stacks: unknown[]): this {
    return this.givenTheSpecWith({ initialStacks: stacks });
  }

  /** One stack on a free cell, holding these chips. */
  givenAStackWithChips(chips: unknown[]): this {
    return this.givenTheInitialStacks([{ cell: FREE_CELL, chips }]);
  }

  givenTheTray(tray: {
    size: number;
    minHeight: number;
    maxHeight: number;
    maxColorsPerStack: number;
  }): this {
    return this.givenTheSpecWith({ tray });
  }

  /** Every cell of the board blocked and no stack, so no free cell is left. */
  givenEveryCellBlocked(): this {
    return this.givenTheSpecWith({
      blocked: SortLevelSpecMother.everyBoardCell(),
      initialStacks: [],
    });
  }

  // WHEN
  whenTheSpecIsValidated(): this {
    this.violations = new SortSpecV1Validator().validate(this.spec);
    return this;
  }

  // THEN
  thenItIsAccepted(): this {
    expect(this.result()).toEqual([]);
    return this;
  }

  /** The exact violations, with their messages. */
  thenItIsRejectedWith(...violations: LevelSpecViolation[]): this {
    expect(this.result()).toEqual(violations);
    return this;
  }

  /** Exactly these fields are reported, in this order. */
  thenTheRejectedFieldsAre(...fields: string[]): this {
    expect(this.fieldsReported()).toEqual(fields);
    return this;
  }

  /** These fields are among the ones reported, in any order. */
  thenTheRejectedFieldsInclude(...fields: string[]): this {
    expect(this.fieldsReported()).toEqual(expect.arrayContaining(fields));
    return this;
  }

  thenTheViolationCountIs(count: number): this {
    expect(this.result()).toHaveLength(count);
    return this;
  }

  /** How many cells the spec that was validated blocks. */
  thenTheBlockedCellCountIs(count: number): this {
    expect(this.fields().blocked).toHaveLength(count);
    return this;
  }

  private fieldsReported(): string[] {
    return this.result().map((violation) => violation.field);
  }

  private fields(): Record<string, unknown> {
    const spec = this.spec;
    if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) {
      throw new Error('the spec is not an object; use givenARawSpec last');
    }
    return Object.fromEntries(Object.entries(spec));
  }

  private result(): readonly LevelSpecViolation[] {
    if (this.violations === null) {
      throw new Error('call whenTheSpecIsValidated first');
    }
    return this.violations;
  }
}
