import {
  FitPlausibility,
  LinesPlausibility,
  MergePlausibility,
  PlausibilityPolicies,
  SortPlausibility,
} from '../../domain/score/plausibility-policy';

/**
 * The plausibility strategy of each game (RN-39), chosen in the composition
 * root. `ScoresModule` and the tests use this one factory, so the policies
 * under test are always the ones the server runs.
 */
export function createPlausibilityPolicies(): PlausibilityPolicies {
  return new PlausibilityPolicies({
    'hexa-lines': new LinesPlausibility(),
    'hexa-fit': new FitPlausibility(),
    'hexa-sort': new SortPlausibility(),
    'hexa-merge': new MergePlausibility(),
  });
}
