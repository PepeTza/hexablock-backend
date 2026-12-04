import { FitSpecV1Validator } from '../../../src/domain/level/fit-spec-v1-validator';
import { FitLevelSpecMother } from '../../builders/fit-level-spec-mother';

const validator = new FitSpecV1Validator();

/** The fields reported for `spec`. */
function fieldsOf(spec: unknown): string[] {
  return validator.validate(spec).map((violation) => violation.field);
}

/** The contract example with some fields replaced. */
function exampleWith(change: Record<string, unknown>): Record<string, unknown> {
  return { ...FitLevelSpecMother.contractExample(), ...change };
}

describe('FitSpecV1Validator', () => {
  it('should_accept_the_contract_example_when_it_is_valid', () => {
    // Act
    const violations = validator.validate(FitLevelSpecMother.contractExample());

    // Assert
    expect(violations).toEqual([]);
  });

  it('should_reject_the_spec_when_it_is_not_an_object', () => {
    // Act
    const violations = validator.validate(['p3-01']);

    // Assert
    expect(violations).toEqual([{ field: 'spec', issue: 'must be an object' }]);
  });

  it('should_report_missing_and_unknown_fields_when_the_keys_differ', () => {
    // Arrange
    const spec = exampleWith({ seed: 7 });
    delete spec.pieces;

    // Act
    const violations = validator.validate(spec);

    // Assert: rule 1.
    expect(violations).toEqual(
      expect.arrayContaining([
        { field: 'spec.pieces', issue: 'is required' },
        { field: 'spec.seed', issue: 'is not allowed' },
      ]),
    );
  });

  it.each([
    { case: 'empty', figure: [] },
    { case: 'not an array', figure: { q: 0, r: 0 } },
  ])(
    'should_reject_the_figure_when_it_is_empty_or_not_an_array: $case',
    ({ figure }) => {
      // Act
      const violations = validator.validate(exampleWith({ figure }));

      // Assert: rule 2.
      expect(violations).toEqual([
        { field: 'spec.figure', issue: 'must be a non-empty array of cells' },
      ]);
    },
  );

  it('should_reject_a_figure_cell_when_it_is_not_exactly_integer_q_and_r', () => {
    // Act
    const fields = fieldsOf(
      exampleWith({
        figure: [
          { q: 0, r: 0 },
          { q: 1.5, r: 0 },
          { q: 1, r: 0, s: -1 },
          'centre',
          { q: 2 ** 53, r: 0 },
        ],
      }),
    );

    // Assert: rule 2.
    expect(fields).toEqual([
      'spec.figure[1]',
      'spec.figure[2].s',
      'spec.figure[3]',
      'spec.figure[4]',
    ]);
  });

  it('should_reject_a_figure_cell_when_it_repeats', () => {
    // Act
    const violations = validator.validate(
      exampleWith({
        figure: [
          { q: 0, r: 0 },
          { q: 1, r: -1 },
          { q: 0, r: 0 },
        ],
      }),
    );

    // Assert: rule 2.
    expect(violations).toEqual([
      { field: 'spec.figure[2]', issue: 'repeats a cell already used' },
    ]);
  });

  it.each([
    { case: 'empty', pieces: [] },
    { case: 'not an array', pieces: 'p3-01' },
  ])(
    'should_reject_the_pieces_when_they_are_empty_or_not_an_array: $case',
    ({ pieces }) => {
      // Act
      const violations = validator.validate(exampleWith({ pieces }));

      // Assert: rule 3.
      expect(violations).toEqual([
        {
          field: 'spec.pieces',
          issue: 'must be a non-empty array of piece ids',
        },
      ]);
    },
  );

  it('should_reject_a_piece_when_it_breaks_the_catalog_id_format', () => {
    // Act
    const fields = fieldsOf(
      exampleWith({ pieces: ['p3-01', 'p6-01', 'p1-00', 'p1-1', 3, 'P1-01'] }),
    );

    // Assert: rule 3, only the format; catalog membership is the client's.
    expect(fields).toEqual([
      'spec.pieces[1]',
      'spec.pieces[2]',
      'spec.pieces[3]',
      'spec.pieces[4]',
      'spec.pieces[5]',
    ]);
  });

  it('should_accept_repeated_piece_ids_when_a_shape_is_used_twice', () => {
    // Act
    const violations = validator.validate(
      exampleWith({ pieces: ['p1-01', 'p2-10', 'p1-01', 'p5-99'] }),
    );

    // Assert: rule 3 allows repeats.
    expect(violations).toEqual([]);
  });

  it.each([
    {
      case: 'not an object',
      starThresholds: 600,
      expected: { field: 'spec.starThresholds', issue: 'must be an object' },
    },
    {
      case: 'a missing key',
      starThresholds: { twoStars: 600 },
      expected: {
        field: 'spec.starThresholds.threeStars',
        issue: 'is required',
      },
    },
    {
      case: 'an unknown key',
      starThresholds: { twoStars: 600, threeStars: 850, oneStar: 100 },
      expected: {
        field: 'spec.starThresholds.oneStar',
        issue: 'is not allowed',
      },
    },
    {
      case: 'zero',
      starThresholds: { twoStars: 0, threeStars: 850 },
      expected: {
        field: 'spec.starThresholds.twoStars',
        issue: 'must be a positive integer',
      },
    },
    {
      case: 'a fraction',
      starThresholds: { twoStars: 600, threeStars: 850.5 },
      expected: {
        field: 'spec.starThresholds.threeStars',
        issue: 'must be a positive integer',
      },
    },
    {
      case: 'a string',
      starThresholds: { twoStars: '600', threeStars: 850 },
      expected: {
        field: 'spec.starThresholds.twoStars',
        issue: 'must be a positive integer',
      },
    },
    {
      case: 'an unsafe integer',
      starThresholds: { twoStars: 600, threeStars: 2 ** 53 },
      expected: {
        field: 'spec.starThresholds.threeStars',
        issue: 'must be a positive integer',
      },
    },
  ])(
    'should_reject_the_thresholds_when_they_are_not_positive_integers_or_keys_differ: $case',
    ({ starThresholds, expected }) => {
      // Act
      const violations = validator.validate(exampleWith({ starThresholds }));

      // Assert: rule 4.
      expect(violations).toEqual([expected]);
    },
  );

  it('should_reject_three_stars_when_it_is_not_above_two_stars', () => {
    // Act
    const violations = validator.validate(
      exampleWith({ starThresholds: { twoStars: 700, threeStars: 700 } }),
    );

    // Assert: rule 4.
    expect(violations).toEqual([
      {
        field: 'spec.starThresholds.threeStars',
        issue: 'must be greater than twoStars',
      },
    ]);
  });

  it('should_report_every_violation_when_several_fields_fail', () => {
    // Act
    const fields = fieldsOf(
      exampleWith({
        figure: [],
        pieces: ['p9-01'],
        starThresholds: { twoStars: 900, threeStars: 800 },
      }),
    );

    // Assert
    expect(fields).toEqual([
      'spec.figure',
      'spec.pieces[0]',
      'spec.starThresholds.threeStars',
    ]);
  });
});
