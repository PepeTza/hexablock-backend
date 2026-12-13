import { ScoreClaimTestAPI } from '../../builders/score-claim/score-claim-test-api';

describe('ScoreClaim', () => {
  it('should_create_a_claim_when_every_game_follows_its_format', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaimFrom(
      'hexa-lines',
      'hexa-fit',
      'hexa-sort',
      'hexa-merge',
    );

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenEveryClaimIsCreated();
  });

  it('should_throw_when_a_level_game_has_no_level_id', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-sort',
      hasLevel: false,
    });

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenItIsRefusedWith('levelId is required in hexa-sort');
  });

  it('should_throw_when_an_endless_game_has_a_level_id', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-lines',
      hasLevel: true,
    });

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenItIsRefusedWith('levelId must be null in hexa-lines');
  });

  it('should_throw_when_fit_has_a_seed', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-fit',
      seed: 42,
    });

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenItIsRefusedWith('seed must be null in hexa-fit');
  });

  it('should_throw_when_lines_has_no_seed', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-lines',
      seed: null,
    });

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenItIsRefusedWith('seed is required in hexa-lines');
  });

  it('should_throw_when_a_count_is_negative', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-merge',
      moveCount: -1,
    });

    // When
    claim.whenItIsCreated();

    // Then
    claim.thenItIsRefusedWith('moveCount must be an integer of 0 or more');
  });

  it('should_return_a_failure_naming_the_rule_when_a_score_claim_is_invalid', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-fit',
      seed: 7,
    });

    // When
    claim.whenEachIsParsed();

    // Then: a value, not an exception.
    claim.thenParsingFailsWith('seed must be null in hexa-fit');
  });

  it('should_return_the_claim_when_its_game_format_holds', () => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({ gameId: 'hexa-lines' });

    // When
    claim.whenEachIsParsed();

    // Then
    claim.thenTheParsedScoreIs(100);
  });

  it('should_reject_a_seed_when_the_game_uses_none', () => {
    // Given: every game claims a score with a seed.
    const claim = new ScoreClaimTestAPI().givenEveryGameClaimsWithASeed(7);

    // When
    claim.whenEachIsParsed();

    // Then: the seed rule follows `usesSeed`; only Hexa Fit has no seed.
    claim.thenTheAcceptanceIs({
      'hexa-lines': true,
      'hexa-fit': false,
      'hexa-sort': true,
      'hexa-merge': true,
    });
  });

  it.each([
    ['negative', -1],
    ['a fraction', 1.5],
    ['above the unsigned 32-bit range', 4_294_967_296],
  ])('should_reject_the_seed_when_it_is_%s', (_case, seed) => {
    // Given (#127, api-contracts §5): the client's seeded random works on
    // unsigned 32-bit integers, so no real game sends this seed.
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-lines',
      seed,
    });

    // When
    claim.whenEachIsParsed();

    // Then
    claim.thenParsingFailsWith('seed must be an integer from 0 to 4294967295');
  });

  it.each([
    ['zero', 0],
    ['the largest', 4_294_967_295],
  ])('should_accept_the_seed_when_it_is_%s', (_case, seed) => {
    // Given
    const claim = new ScoreClaimTestAPI().givenAClaim({
      gameId: 'hexa-lines',
      seed,
    });

    // When
    claim.whenEachIsParsed();

    // Then
    claim.thenTheAcceptanceIs({ 'hexa-lines': true });
  });
});
