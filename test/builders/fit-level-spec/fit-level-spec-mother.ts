/** The top-level fields of a Hexa Fit spec v1 (api-contracts §6). */
export type FitSpecField = 'figure' | 'pieces' | 'starThresholds';

/**
 * Object Mother: Hexa Fit level specs (api-contracts §6), so a new field
 * changes only this file.
 *
 * Escape hatch: the spec validator exists to reject malformed JSON, so
 * `aSpecWith` deliberately accepts any value for any key (wrong JSON types,
 * unknown keys) and can drop required fields. `build` therefore does not
 * refuse an invalid spec; it only refuses removing a field the spec does
 * not have, which would be a mistake in the test itself.
 */
export class FitLevelSpecMother {
  /** The JSON example of api-contracts §6, which must be valid. */
  static contractExample(): Record<string, unknown> {
    return FitLevelSpecMother.build({}, []);
  }

  /**
   * The contract example with some fields replaced or added (`change`) and
   * some fields deleted (`removed`), valid or not.
   */
  static aSpecWith(
    change: Record<string, unknown>,
    removed: readonly FitSpecField[] = [],
  ): Record<string, unknown> {
    return FitLevelSpecMother.build(change, removed);
  }

  private static build(
    change: Record<string, unknown>,
    removed: readonly FitSpecField[],
  ): Record<string, unknown> {
    const spec: Record<string, unknown> = {
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
        { q: -1, r: 0 },
      ],
      pieces: ['p3-01'],
      starThresholds: { twoStars: 600, threeStars: 850 },
      ...change,
    };
    for (const field of removed) {
      if (!(field in spec)) {
        throw new Error(`The spec has no field ${field} to remove`);
      }
      delete spec[field];
    }
    return spec;
  }
}
