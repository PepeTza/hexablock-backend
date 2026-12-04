import type { PublishedLevel } from '../../src/application/ports/level-catalog';
import type { PublishLevelInput } from '../../src/application/use-cases/publish-level.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import { ADMIN_ACTION_AT, ADMIN_ID } from './port-fakes';

/** The admin who publishes levels in every scenario. */

/** The moment every stored level was published unless a test names another. */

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

  /**
   * The Hexa Sort spec v1 example of `api-contracts.md` §6, which is valid.
   * The client's Pact contract carries the same example.
   */
  static contractExample(): Record<string, unknown> {
    return {
      radius: 2,
      blocked: [{ q: 0, r: 0 }],
      initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
      colors: 4,
      tray: { size: 1, minHeight: 2, maxHeight: 6, maxColorsPerStack: 2 },
      goals: 5,
    };
  }

  /** A level of any game already in the catalog, identified as `<gameId>-<order>`. */
  static publishedLevel(gameId: GameId, order: number): PublishedLevel {
    return {
      id: `${gameId}-${order}`,
      gameId,
      order,
      schemaVersion: 1,
      spec: {},
      publishedAt: ADMIN_ACTION_AT,
    };
  }
}
