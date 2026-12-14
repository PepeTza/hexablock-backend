import { SortSpecValidatorTestAPI } from '../../builders/sort-level-spec/sort-spec-validator-test-api';

describe('SortSpecV1Validator', () => {
  it('should_accept_the_contract_example_when_it_is_valid', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheContractExample();

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsAccepted();
  });

  it('should_reject_the_spec_when_it_is_not_an_object', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenARawSpec([1, 2]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({ field: 'spec', issue: 'must be an object' });
  });

  it('should_reject_the_radius_when_it_is_not_2', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({ radius: 3 });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.radius');
  });

  it('should_report_missing_and_unknown_fields_when_the_keys_differ', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI()
      .givenTheSpecWith({ theme: 'dark' })
      .givenTheFieldRemoved('goals');

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsInclude('spec.goals', 'spec.theme');
  });

  it.each([
    ['a decimal q', { q: 0.5, r: 0 }],
    ['a string r', { q: 0, r: '1' }],
    ['a null q', { q: null, r: 0 }],
  ])('should_reject_a_cell_when_it_has_%s', (_case, cell) => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheBlockedCells([cell]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsInclude('spec.blocked[0]');
  });

  it('should_report_a_missing_r_once_when_a_cell_has_only_q', () => {
    // Given (#126)
    const spec = new SortSpecValidatorTestAPI().givenTheBlockedCells([
      { q: 0 },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({
      field: 'spec.blocked[0].r',
      issue: 'is required',
    });
  });

  it.each([
    'radius',
    'blocked',
    'initialStacks',
    'colors',
    'tray',
    'goals',
  ] as const)(
    'should_report_only_is_required_when_the_spec_has_no_%s',
    (field) => {
      // Given (#126)
      const spec = new SortSpecValidatorTestAPI().givenTheFieldRemoved(field);

      // When
      spec.whenTheSpecIsValidated();

      // Then
      spec.thenItIsRejectedWith({
        field: `spec.${field}`,
        issue: 'is required',
      });
    },
  );

  it.each(['size', 'minHeight', 'maxHeight', 'maxColorsPerStack'])(
    'should_report_only_is_required_when_the_tray_has_no_%s',
    (key) => {
      // Given (#126)
      const tray: Record<string, unknown> = {
        size: 1,
        minHeight: 2,
        maxHeight: 6,
        maxColorsPerStack: 2,
      };
      delete tray[key];
      const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({ tray });

      // When
      spec.whenTheSpecIsValidated();

      // Then
      spec.thenItIsRejectedWith({
        field: `spec.tray.${key}`,
        issue: 'is required',
      });
    },
  );

  it.each([
    ['cell', { chips: [0] }],
    ['chips', { cell: { q: 1, r: -1 } }],
  ])(
    'should_report_only_is_required_when_an_initial_stack_has_no_%s',
    (key, stack) => {
      // Given (#126)
      const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
        stack,
      ]);

      // When
      spec.whenTheSpecIsValidated();

      // Then
      spec.thenItIsRejectedWith({
        field: `spec.initialStacks[0].${key}`,
        issue: 'is required',
      });
    },
  );

  it.each([
    ['goals', { goals: null }, 'spec.goals'],
    ['colors', { colors: null }, 'spec.colors'],
    [
      'tray.size',
      {
        tray: { size: null, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
      },
      'spec.tray.size',
    ],
    [
      'tray.maxColorsPerStack',
      {
        tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: null },
      },
      'spec.tray.maxColorsPerStack',
    ],
    [
      'initialStacks[0].cell',
      { initialStacks: [{ cell: null, chips: [0] }] },
      'spec.initialStacks[0].cell',
    ],
  ])(
    'should_report_the_field_when_%s_is_present_but_null',
    (_case, change, field) => {
      // Given (#126): only a missing key is skipped, never a null one.
      const spec = new SortSpecValidatorTestAPI().givenTheSpecWith(change);

      // When
      spec.whenTheSpecIsValidated();

      // Then
      spec.thenTheRejectedFieldsAre(field);
    },
  );

  it('should_report_both_faults_when_a_cell_has_a_text_q_and_no_r', () => {
    // Given (#126): two different faults, so two violations.
    const spec = new SortSpecValidatorTestAPI().givenTheBlockedCells([
      { q: 'x' },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith(
      { field: 'spec.blocked[0].r', issue: 'is required' },
      { field: 'spec.blocked[0]', issue: 'q and r must be integers' },
    );
  });

  it.each([
    ['negative', -1],
    ['equal to colors', 4],
    ['a decimal', 1.5],
  ])('should_reject_a_chip_when_it_is_%s', (_case, chip) => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenAStackWithChips([0, chip]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.initialStacks[0].chips[1]');
  });

  it.each([
    ['empty', []],
    ['10 chips', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ])('should_reject_the_chips_when_they_are_%s', (_case, chips) => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenAStackWithChips(chips);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.initialStacks[0].chips');
  });

  it('should_reject_a_cell_when_it_is_outside_the_board', () => {
    // Given: (2, 1) is 3 steps from the centre (rule 1).
    const spec = new SortSpecValidatorTestAPI().givenTheBlockedCells([
      { q: 2, r: 1 },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.blocked[0]');
  });

  it('should_reject_a_cell_when_it_repeats_inside_one_list', () => {
    // Given (rule 2)
    const spec = new SortSpecValidatorTestAPI().givenTheBlockedCells([
      { q: 0, r: 0 },
      { q: 0, r: 0 },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.blocked[1]');
  });

  it('should_reject_a_cell_when_it_repeats_across_both_lists', () => {
    // Given (rule 2): the stack sits on the blocked centre.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 0, r: 0 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.initialStacks[0].cell');
  });

  it('should_reject_the_board_when_two_neighbouring_stacks_share_their_top_colour', () => {
    // Given (rule 5, #120): (1, -1) and (1, 0) are neighbours, both with
    // colour 1 on top, so the cascade would never join them.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [0, 0, 1] },
      { cell: { q: 1, r: 0 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({
      field: 'spec.initialStacks[1]',
      issue: 'has the same top colour as its neighbour spec.initialStacks[0]',
    });
  });

  it.each([
    { q: 1, r: 0 },
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
  ])(
    'should_reject_the_board_when_the_matching_neighbour_is_at_($q, $r)',
    (neighbour) => {
      // Given: a stack in the centre and one on each of its six sides.
      const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({
        blocked: [],
        initialStacks: [
          { cell: { q: 0, r: 0 }, chips: [2] },
          { cell: neighbour, chips: [3, 2] },
        ],
      });

      // When
      spec.whenTheSpecIsValidated();

      // Then
      spec.thenTheRejectedFieldsAre('spec.initialStacks[1]');
    },
  );

  it('should_report_each_pair_once_when_three_stacks_in_a_row_share_their_top', () => {
    // Given: (1, -1), (1, 0) and (1, 1) in a row, colour 1 on top of each.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [1] },
      { cell: { q: 1, r: 0 }, chips: [1] },
      { cell: { q: 1, r: 1 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre(
      'spec.initialStacks[1]',
      'spec.initialStacks[2]',
    );
  });

  it('should_report_only_the_broken_rule_when_a_matching_stack_is_off_the_board', () => {
    // Given: (2, 0) and (3, -1) are neighbours with colour 1 on top, but
    // (3, -1) is outside the board.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 2, r: 0 }, chips: [1] },
      { cell: { q: 3, r: -1 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({
      field: 'spec.initialStacks[1].cell',
      issue: 'is outside the board',
    });
  });

  it('should_report_only_the_broken_rule_when_a_matching_top_chip_is_out_of_range', () => {
    // Given: neighbours with chip 7 on top, but the level has 4 colours.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [7] },
      { cell: { q: 1, r: 0 }, chips: [7] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre(
      'spec.initialStacks[0].chips[0]',
      'spec.initialStacks[1].chips[0]',
    );
  });

  it('should_report_only_the_colours_when_they_are_invalid_and_neighbours_share_their_top', () => {
    // Given: neighbours with chip 0 on top, but `colors` is out of range,
    // so the chips cannot be checked yet.
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({
      colors: 9,
      initialStacks: [
        { cell: { q: 1, r: -1 }, chips: [0] },
        { cell: { q: 1, r: 0 }, chips: [0] },
      ],
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.colors');
  });

  it('should_accept_the_board_when_neighbouring_stacks_differ_on_top', () => {
    // Given: neighbours, but colour 1 and colour 0 on top.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [0, 0, 1] },
      { cell: { q: 1, r: 0 }, chips: [1, 0] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsAccepted();
  });

  it('should_accept_the_board_when_same_top_colours_are_not_neighbours', () => {
    // Given: colour 1 on top of both, but (1, -1) and (-2, 2) are far apart.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [0, 0, 1] },
      { cell: { q: -2, r: 2 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsAccepted();
  });

  it('should_reject_the_level_when_no_free_cell_is_left', () => {
    // Given: all 19 cells of the radius-2 board are blocked (rule 4).
    const spec = new SortSpecValidatorTestAPI().givenEveryCellBlocked();

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheBlockedCellCountIs(19).thenTheRejectedFieldsAre('spec');
  });

  it('should_reject_the_tray_when_min_height_is_above_max_height', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheTray({
      size: 1,
      minHeight: 7,
      maxHeight: 6,
      maxColorsPerStack: 2,
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.tray.maxHeight');
  });

  it.each([
    ['min height 0', { minHeight: 0 }, 'spec.tray.minHeight'],
    ['min height 1.5', { minHeight: 1.5 }, 'spec.tray.minHeight'],
    ['max height 10', { maxHeight: 10 }, 'spec.tray.maxHeight'],
    ['max height 2.5', { maxHeight: 2.5 }, 'spec.tray.maxHeight'],
  ])('should_reject_the_tray_when_it_has_%s', (_case, change, field) => {
    // Given (#123): heights are integers from 1 to 9.
    const spec = new SortSpecValidatorTestAPI().givenTheTray({
      size: 1,
      minHeight: 2,
      maxHeight: 6,
      maxColorsPerStack: 2,
      ...change,
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre(field);
  });

  it('should_reject_max_colors_per_stack_when_it_exceeds_colors', () => {
    // Given (#123): the level has 4 colours.
    const spec = new SortSpecValidatorTestAPI().givenTheTray({
      size: 1,
      minHeight: 2,
      maxHeight: 6,
      maxColorsPerStack: 5,
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.tray.maxColorsPerStack');
  });

  it.each([
    [
      'the tray',
      {
        tray: {
          size: 1,
          minHeight: 2,
          maxHeight: 6,
          maxColorsPerStack: 2,
          speed: 1,
        },
      },
      'spec.tray.speed',
    ],
    [
      'an initial stack',
      { initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0], height: 1 }] },
      'spec.initialStacks[0].height',
    ],
  ])('should_reject_an_unknown_key_when_%s_has_one', (_case, change, field) => {
    // Given (#123)
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith(change);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({ field, issue: 'is not allowed' });
  });

  it('should_reject_a_cell_when_two_initial_stacks_share_it', () => {
    // Given (#123, rule 2): different tops, so only the repeat is wrong.
    const spec = new SortSpecValidatorTestAPI().givenTheInitialStacks([
      { cell: { q: 1, r: -1 }, chips: [0] },
      { cell: { q: 1, r: -1 }, chips: [1] },
    ]);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({
      field: 'spec.initialStacks[1].cell',
      issue: 'repeats a cell already used',
    });
  });

  it('should_reject_the_level_when_blocked_cells_and_stacks_fill_the_board', () => {
    // Given (#123, rule 4): the stacks count as used cells too.
    const spec =
      new SortSpecValidatorTestAPI().givenEveryCellUsedByBlockedCellsAndStacks();

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsRejectedWith({
      field: 'spec',
      issue: 'leaves no free cell to place a stack',
    });
  });

  it('should_accept_max_colors_per_stack_when_it_exceeds_max_height', () => {
    // Given: it is an upper bound (api-contracts §6).
    const spec = new SortSpecValidatorTestAPI().givenTheTray({
      size: 1,
      minHeight: 1,
      maxHeight: 2,
      maxColorsPerStack: 4,
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenItIsAccepted();
  });

  it.each([
    ['colors below 2', { colors: 1 }, 'spec.colors'],
    ['colors above 8', { colors: 9 }, 'spec.colors'],
    ['goals of 0', { goals: 0 }, 'spec.goals'],
    ['goals above 99', { goals: 100 }, 'spec.goals'],
    [
      'maxColorsPerStack of 0',
      {
        tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 0 },
      },
      'spec.tray.maxColorsPerStack',
    ],
  ])('should_reject_the_spec_when_it_has_%s', (_case, change, field) => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith(change);

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsInclude(field);
  });

  it('should_reject_the_tray_when_its_size_is_not_1', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheTray({
      size: 2,
      minHeight: 2,
      maxHeight: 6,
      maxColorsPerStack: 2,
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre('spec.tray.size');
  });

  it('should_report_each_field_when_it_has_the_wrong_json_type', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({
      tray: 'small',
      blocked: { q: 0, r: 0 },
      initialStacks: [7, { cell: 'centre', chips: 'red' }],
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec.thenTheRejectedFieldsAre(
      'spec.tray',
      'spec.blocked',
      'spec.initialStacks[0]',
      'spec.initialStacks[1].chips',
      'spec.initialStacks[1].cell',
    );
  });

  it('should_report_every_violation_when_several_fields_fail', () => {
    // Given
    const spec = new SortSpecValidatorTestAPI().givenTheSpecWith({
      radius: 4,
      goals: 0,
      blocked: [{ q: 5, r: 5 }],
    });

    // When
    spec.whenTheSpecIsValidated();

    // Then
    spec
      .thenTheRejectedFieldsInclude(
        'spec.radius',
        'spec.goals',
        'spec.blocked[0]',
      )
      .thenTheViolationCountIs(3);
  });
});
