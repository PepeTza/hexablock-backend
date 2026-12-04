/**
 * Object Mother (Testing API): Hexa Fit level specs (api-contracts §6), so a
 * new field changes only this file.
 */
export class FitLevelSpecMother {
  /** The JSON example of api-contracts §6, which must be valid. */
  static contractExample(): Record<string, unknown> {
    return {
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
        { q: -1, r: 0 },
      ],
      pieces: ['p3-01'],
      starThresholds: { twoStars: 600, threeStars: 850 },
    };
  }
}
