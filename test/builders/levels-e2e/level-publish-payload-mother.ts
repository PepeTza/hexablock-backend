import { FitLevelSpecMother } from '../fit-level-spec/fit-level-spec-mother';
import { SortLevelSpecMother } from '../sort-level-spec/sort-level-spec-mother';

export type LevelPublishPayload = Record<string, unknown>;

/**
 * Object Mother for `POST /api/v1/levels/:gameId` E2E payloads. Can build
 * deliberately invalid bodies and specs because rejecting them with 400/422
 * is part of the API contract.
 */
export class LevelPublishPayloadMother {
  static aValidSortPublishBody(
    overrides: LevelPublishPayload = {},
  ): LevelPublishPayload {
    return LevelPublishPayloadMother.build({
      schemaVersion: 1,
      spec: SortLevelSpecMother.contractExample(),
      seedConfig: { mode: 'fixed', value: 4_294_967_295 },
      ...overrides,
    });
  }

  static aRandomSortPublishBody(): LevelPublishPayload {
    return LevelPublishPayloadMother.aValidSortPublishBody({
      seedConfig: { mode: 'random' },
    });
  }

  static aSortBodyWithoutSeedConfig(): LevelPublishPayload {
    return LevelPublishPayloadMother.build({
      schemaVersion: 1,
      spec: SortLevelSpecMother.contractExample(),
    });
  }

  static aSortBodyWithBlockedCellOutsideBoard(): LevelPublishPayload {
    return LevelPublishPayloadMother.aValidSortPublishBody({
      spec: {
        ...SortLevelSpecMother.contractExample(),
        blocked: [{ q: 2, r: 1 }],
      },
    });
  }

  static aSortBodyWithUnstableNeighbouringStacks(): LevelPublishPayload {
    return LevelPublishPayloadMother.aValidSortPublishBody({
      spec: {
        ...SortLevelSpecMother.contractExample(),
        initialStacks: [
          { cell: { q: 1, r: -1 }, chips: [0, 0, 1] },
          { cell: { q: 1, r: 0 }, chips: [1] },
        ],
      },
    });
  }

  static aValidFitPublishBody(
    overrides: LevelPublishPayload = {},
  ): LevelPublishPayload {
    return LevelPublishPayloadMother.build({
      schemaVersion: 1,
      spec: FitLevelSpecMother.contractExample(),
      ...overrides,
    });
  }

  static aFitBodyWithInvalidStarThresholds(): LevelPublishPayload {
    return LevelPublishPayloadMother.aValidFitPublishBody({
      spec: {
        ...FitLevelSpecMother.contractExample(),
        starThresholds: { twoStars: 850, threeStars: 600 },
      },
    });
  }

  static aFitBodyWithNullSeedConfig(): LevelPublishPayload {
    return LevelPublishPayloadMother.build({
      schemaVersion: 1,
      spec: {},
      seedConfig: null,
    });
  }

  private static build(data: LevelPublishPayload): LevelPublishPayload {
    return { ...data };
  }
}
