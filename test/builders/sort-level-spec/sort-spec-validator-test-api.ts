import type { LevelSpecViolation } from '../../../src/domain/level/level-spec-validator';
import { SortSpecV1Validator } from '../../../src/domain/level/sort-spec-v1-validator';
import {
  type Cell,
  SortLevelSpecMother,
  type SortSpecField,
} from './sort-level-spec-mother';

/** The cell of the contract example's only stack, free on the board. */
const FREE_CELL: Cell = { q: 1, r: -1 };

/**
 * Testing API: the format checks of a Hexa Sort spec v1 (api-contracts §6).
 * `given` starts from the valid contract example and records what the test
 * changes; `when` builds the spec with `SortLevelSpecMother` and validates
 * it; `then` reads the violations it reports.
 *
 * Escape hatch: the validator exists to refuse malformed JSON, so a test must
 * be able to send what no typed actor allows (`tray: 'small'`, a number where
 * a stack should be, a missing key, a value that is not an object). For that,
 * `givenTheSpecWith(change)` overwrites fields with any value,
 * `givenTheFieldRemoved(name)` deletes a key and `givenARawSpec(value)` sends
 * any value as the whole spec. The spec is kept as `unknown` on purpose.
 */
export class SortSpecValidatorTestAPI {
  private change: Record<string, unknown> = {};
  private removed: SortSpecField[] = [];
  private raw: { readonly value: unknown } | null = null;
  private spec: unknown = null;
  private violations: readonly LevelSpecViolation[] | null = null;

  // GIVEN
  givenTheContractExample(): this {
    this.change = {};
    this.removed = [];
    this.raw = null;
    return this;
  }

  /** Overwrites (or adds) fields of the spec with any value, valid or not. */
  givenTheSpecWith(change: Record<string, unknown>): this {
    this.change = { ...this.change, ...change };
    this.removed = this.removed.filter((field) => !(field in change));
    return this;
  }

  /** Deletes a key of the spec, so it is missing. */
  givenTheFieldRemoved(name: SortSpecField): this {
    const change = { ...this.change };
    delete change[name];
    this.change = change;
    this.removed = [...this.removed, name];
    return this;
  }

  /** Sends any value as the whole spec, even one that is not an object. */
  givenARawSpec(value: unknown): this {
    this.raw = { value };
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

  /**
   * Every cell used, two of them by stacks (with different top colours) and
   * the rest blocked, so the free-cell count must include the stacks.
   */
  givenEveryCellUsedByBlockedCellsAndStacks(): this {
    const [first, second, ...rest] = SortLevelSpecMother.everyBoardCell();
    return this.givenTheSpecWith({
      blocked: rest,
      initialStacks: [
        { cell: first, chips: [0] },
        { cell: second, chips: [1] },
      ],
    });
  }

  // WHEN
  whenTheSpecIsValidated(): this {
    this.spec =
      this.raw === null
        ? SortLevelSpecMother.aSpecWith(this.change, this.removed)
        : this.raw.value;
    this.violations = new SortSpecV1Validator().validate(this.spec);
    return this;
  }

  // THEN
  thenItIsAccepted(): this {
    expect(this.result()).toEqual([]);
    return this;
  }

  /** Exactly these violations, with their messages, in this order. */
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
    expect(this.validatedFields().blocked).toHaveLength(count);
    return this;
  }

  private fieldsReported(): string[] {
    return this.result().map((violation) => violation.field);
  }

  private validatedFields(): Record<string, unknown> {
    this.result();
    const spec = this.spec;
    if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) {
      throw new Error('the validated spec is not an object');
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
