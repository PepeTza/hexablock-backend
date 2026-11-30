import type { PublishedLevel } from '../../src/application/ports/level-catalog';
import type { PublishLevelInput } from '../../src/application/use-cases/publish-level.use-case';
import type { GameId } from '../../src/domain/game/game-id';

/** The admin who publishes levels in every scenario. */
export const ADMIN_ID = 'admin-1';

/** The moment every stored level was published unless a test names another. */
const DEFAULT_PUBLISHED_AT = new Date('2026-11-24T10:00:00Z');

/**
 * Object Mother (Testing API): a Hexa Sort level as the admin sends it and
 * levels as the catalog stores them, so a new field changes only this file.
 */
export class SortLevelSpecMother {
  /** A valid Hexa Sort publish request, with the fields a test changes. */
  static input(change: Partial<PublishLevelInput> = {}): PublishLevelInput {
    return {
      publishedBy: ADMIN_ID,
      gameId: 'hexa-sort',
      schemaVersion: 1,
      spec: { goals: 5 },
      seedConfig: { mode: 'random' },
      ...change,
    };
  }

  /** A level already in the catalog, identified as `<gameId>-<order>`. */
  static level(gameId: GameId, order: number): PublishedLevel {
    return {
      id: `${gameId}-${order}`,
      gameId,
      order,
      schemaVersion: 1,
      spec: {},
      publishedAt: DEFAULT_PUBLISHED_AT,
    };
  }
}
