import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import type {
  ILevelCatalog,
  PublishedLevel,
} from '../../../src/application/ports/level-catalog';
import { ListLevelsUseCase } from '../../../src/application/use-cases/list-levels.use-case';
import { PublishLevelUseCase } from '../../../src/application/use-cases/publish-level.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import type {
  LevelDefinition,
  LevelDefinitionProps,
} from '../../../src/domain/level/level-definition';
import {
  type ILevelSpecValidator,
  LevelSpecValidators,
  type LevelSpecViolation,
} from '../../../src/domain/level/level-spec-validator';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { SortLevelSpecMother } from '../sort-level-spec/sort-level-spec-mother';
import { SeedConfigMother } from '../seed-settings/seed-config-mother';

const ADMIN_ID = 'admin-1';
const PUBLISHED_AT = new Date('2026-11-24T10:00:00.000Z');

type SeedChoice = 'present' | 'absent';

class InMemoryLevelCatalog implements ILevelCatalog {
  private readonly levels: PublishedLevel[] = [];
  private readonly definitions: LevelDefinitionProps[] = [];

  seed(level: PublishedLevel): void {
    this.levels.push(level);
  }

  publish(level: LevelDefinition): Promise<PublishedLevel> {
    this.definitions.push({
      publishedBy: level.publishedBy,
      gameId: level.gameId,
      schemaVersion: level.schemaVersion,
      spec: level.spec,
      seedConfig: level.seedConfig,
    });
    const order =
      this.levels.filter((existing) => existing.gameId === level.gameId)
        .length + 1;
    const published: PublishedLevel = {
      id: `level-${this.levels.length + 1}`,
      gameId: level.gameId,
      order,
      schemaVersion: level.schemaVersion,
      spec: level.spec,
      publishedAt: PUBLISHED_AT,
    };
    this.levels.push(published);
    return Promise.resolve(published);
  }

  listAfter(gameId: GameId, after: number): Promise<PublishedLevel[]> {
    return Promise.resolve(
      this.levels
        .filter((level) => level.gameId === gameId && level.order > after)
        .sort((left, right) => left.order - right.order),
    );
  }

  storedLevels(): readonly PublishedLevel[] {
    return [...this.levels];
  }

  storedDefinitions(): readonly LevelDefinitionProps[] {
    return [...this.definitions];
  }
}

/** Testing API for listing the catalog and publishing validated levels. */
export class LevelCatalogTestAPI {
  private catalog: InMemoryLevelCatalog | null = null;
  private readonly supportedSchemas = new Map<
    GameId,
    readonly LevelSpecViolation[]
  >([['hexa-sort', []]]);
  private readonly priorLevels: {
    gameId: GameId;
    orders: readonly number[];
  }[] = [];
  private listGame: GameId = 'hexa-sort';
  private afterOrder: number | undefined;
  private publishGame: GameId = 'hexa-sort';
  private publishSeed: SeedChoice = 'present';
  private listing: PublishedLevel[] | null = null;
  private published: PublishedLevel | null = null;
  private error: unknown = null;

  // GIVEN
  givenStoredLevels(gameId: GameId, ...orders: number[]): this {
    this.priorLevels.push({ gameId, orders });
    return this;
  }

  givenTheCatalogIsListedFor(gameId: GameId, after?: number): this {
    this.listGame = gameId;
    this.afterOrder = after;
    return this;
  }

  givenTheAdminWillPublishFor(gameId: GameId, seed: SeedChoice): this {
    this.publishGame = gameId;
    this.publishSeed = seed;
    return this;
  }

  givenSchemaIsSupportedFor(gameId: GameId): this {
    this.supportedSchemas.set(gameId, []);
    return this;
  }

  givenTheSpecHasViolations(
    gameId: GameId,
    violations: readonly LevelSpecViolation[],
  ): this {
    this.supportedSchemas.set(gameId, violations);
    return this;
  }

  // WHEN
  async whenTheLevelsAreListed(): Promise<this> {
    this.prepareCatalog();
    try {
      this.listing = await new ListLevelsUseCase(
        this.requiredCatalog(),
      ).execute(this.listGame, this.afterOrder);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheLevelIsPublished(): Promise<this> {
    this.prepareCatalog();
    const validators = [...this.supportedSchemas].map(([gameId, violations]) =>
      this.validatorFor(gameId, violations),
    );
    const seedConfig =
      this.publishSeed === 'present' ? SeedConfigMother.random() : null;
    try {
      this.published = await new PublishLevelUseCase(
        this.requiredCatalog(),
        new LevelSpecValidators(validators),
      ).execute(
        SortLevelSpecMother.input({
          publishedBy: ADMIN_ID,
          gameId: this.publishGame,
          seedConfig,
        }),
      );
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheListedOrdersAre(orders: readonly number[]): this {
    expect(this.error).toBeNull();
    expect(this.listing?.map((level) => level.order)).toEqual(orders);
    expect(this.listing?.map((level) => level.id)).toEqual(
      orders.map((order) => `${this.listGame}-${order}`),
    );
    return this;
  }

  thenTheLevelWasPublishedAtTheNextOrder(order: number): this {
    expect(this.error).toBeNull();
    expect(this.published?.order).toBe(order);
    expect(this.requiredCatalog().storedDefinitions()).toEqual([
      {
        publishedBy: ADMIN_ID,
        gameId: this.publishGame,
        schemaVersion: 1,
        spec: { goals: 5 },
        seedConfig:
          this.publishSeed === 'present' ? SeedConfigMother.random() : null,
      },
    ]);
    return this;
  }

  thenLevelOperationIsRejectedAs(
    kind: ApplicationErrorKind,
    message: string,
  ): this {
    expectApplicationError(this.error, kind, message);
    expect(this.requiredCatalog().storedDefinitions()).toEqual([]);
    return this;
  }

  thenNoLevelWasPublished(): this {
    expect(this.requiredCatalog().storedLevels()).toEqual([]);
    return this;
  }

  private prepareCatalog(): void {
    if (this.catalog !== null) return;
    this.catalog = new InMemoryLevelCatalog();
    for (const { gameId, orders } of this.priorLevels) {
      for (const order of orders) {
        this.catalog.seed(SortLevelSpecMother.publishedLevel(gameId, order));
      }
    }
  }

  private requiredCatalog(): InMemoryLevelCatalog {
    if (this.catalog === null) throw new Error('The catalog fake is not ready');
    return this.catalog;
  }

  private validatorFor(
    gameId: GameId,
    violations: readonly LevelSpecViolation[],
  ): ILevelSpecValidator {
    return {
      gameId,
      schemaVersion: 1,
      validate: () => violations,
    };
  }
}
