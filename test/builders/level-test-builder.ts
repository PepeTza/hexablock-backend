import type {
  ILevelCatalog,
  PublishedLevel,
} from '../../src/application/ports/level-catalog';
import { ListLevelsUseCase } from '../../src/application/use-cases/list-levels.use-case';
import {
  type PublishLevelInput,
  PublishLevelUseCase,
} from '../../src/application/use-cases/publish-level.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import type {
  LevelDefinition,
  LevelDefinitionProps,
} from '../../src/domain/level/level-definition';
import {
  type ILevelSpecValidator,
  LevelSpecValidators,
  type LevelSpecViolation,
} from '../../src/domain/level/level-spec-validator';
import { ADMIN_ACTION_AT } from './port-fakes';
import { SortLevelSpecMother } from './sort-level-spec-mother';

/** The moment the fake catalog stamps on every level it publishes. */

/**
 * Fake `ILevelCatalog`: appends in memory, numbering each game from 1, and
 * lists a game's levels after an order, sorted, as the port promises.
 */
class InMemoryLevelCatalog implements ILevelCatalog {
  /** What the use case asked the catalog to publish, in order. */
  readonly published: LevelDefinition[] = [];

  constructor(private readonly stored: PublishedLevel[]) {}

  publish(level: LevelDefinition): Promise<PublishedLevel> {
    this.published.push(level);
    const order =
      this.stored.filter((other) => other.gameId === level.gameId).length + 1;
    const created: PublishedLevel = {
      id: `level-${this.published.length}`,
      gameId: level.gameId,
      order,
      schemaVersion: level.schemaVersion,
      spec: level.spec,
      publishedAt: ADMIN_ACTION_AT,
    };
    this.stored.push(created);
    return Promise.resolve(created);
  }

  listAfter(gameId: GameId, after: number): Promise<PublishedLevel[]> {
    return Promise.resolve(
      this.stored
        .filter((stored) => stored.gameId === gameId && stored.order > after)
        .sort((a, b) => a.order - b.order),
    );
  }
}

/** A validator stub that reports the given violations for any spec. */
function stubValidator(
  gameId: GameId,
  violations: readonly LevelSpecViolation[],
): ILevelSpecValidator {
  return { gameId, schemaVersion: 1, validate: () => violations };
}

/**
 * Testing API handle for the level catalog (CU-15, CU-17): tests publish and
 * list levels and observe what reached the catalog, never the wiring.
 */
export class LevelScenario {
  constructor(
    private readonly catalog: InMemoryLevelCatalog,
    private readonly validators: LevelSpecValidators,
  ) {}

  whenPublishing(input: PublishLevelInput): Promise<PublishedLevel> {
    return new PublishLevelUseCase(this.catalog, this.validators).execute(
      input,
    );
  }

  whenListing(gameId: GameId, after?: number): Promise<PublishedLevel[]> {
    return new ListLevelsUseCase(this.catalog).execute(gameId, after);
  }

  /** The levels the use case asked the catalog to publish, in order. */
  published(): readonly LevelDefinitionProps[] {
    return this.catalog.published.map((level) => ({
      publishedBy: level.publishedBy,
      gameId: level.gameId,
      schemaVersion: level.schemaVersion,
      spec: level.spec,
      seedConfig: level.seedConfig,
    }));
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * the level catalog and the known spec formats in ubiquitous language,
 * hiding the fakes of the ports. By default the server knows Hexa Sort
 * schema version 1 and accepts any spec of it.
 */
export class LevelTestBuilder {
  private readonly stored: PublishedLevel[] = [];
  private readonly violationsByGame = new Map<
    GameId,
    readonly LevelSpecViolation[]
  >([['hexa-sort', []]]);

  givenPublishedLevels(gameId: GameId, ...orders: number[]): this {
    for (const order of orders) {
      this.stored.push(SortLevelSpecMother.publishedLevel(gameId, order));
    }
    return this;
  }

  /** The server knows schema version 1 of this game and accepts any spec. */
  givenSupportedSchema(gameId: GameId): this {
    this.violationsByGame.set(gameId, []);
    return this;
  }

  /** Schema version 1 of this game reports these violations for any spec. */
  givenSpecViolations(
    gameId: GameId,
    violations: readonly LevelSpecViolation[],
  ): this {
    this.violationsByGame.set(gameId, violations);
    return this;
  }

  build(): LevelScenario {
    const validators = [...this.violationsByGame].map(([gameId, violations]) =>
      stubValidator(gameId, violations),
    );
    return new LevelScenario(
      new InMemoryLevelCatalog([...this.stored]),
      new LevelSpecValidators(validators),
    );
  }
}
