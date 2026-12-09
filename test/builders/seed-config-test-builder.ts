import type {
  ISeedConfigStore,
  LevelSeedConfig,
  SeedTarget,
  StoredSeedConfig,
} from '../../src/application/ports/seed-config-store';
import { ConfigureSeedUseCase } from '../../src/application/use-cases/configure-seed.use-case';
import {
  GetSeedConfigUseCase,
  type SeedConfigView,
} from '../../src/application/use-cases/get-seed-config.use-case';
import type { GameId } from '../../src/domain/game/game-id';
import type { SeedConfig as SeedConfigRow } from '@prisma/client';

import { SeedConfig, type SeedMode } from '../../src/domain/seed/seed-config';
import { ADMIN_ACTION_AT, ADMIN_ID, FakeLevelRepository } from './port-fakes';

/** The admin who changes the seed configs in every scenario. */

/** The moment the store records for every save. */

/**
 * Object Mother (Testing API): the seed configs the tests name, so a new
 * field of a config changes only this file.
 */
export class SeedConfigMother {
  /** A fixed seed, `42` unless a test names another value. */
  static fixed(value = 42): SeedConfig {
    return SeedConfig.create('fixed', value);
  }

  /** The random mode, also the default of what was never configured. */
  static random(): SeedConfig {
    return SeedConfig.random();
  }

  /** A config the admin saved at `ADMIN_ACTION_AT`. */
  static stored(config: SeedConfig): StoredSeedConfig {
    return { config, updatedAt: ADMIN_ACTION_AT };
  }
}

/** Object Mother: rows of the `seed_configs` table, as Prisma returns them. */
export class SeedConfigRowMother {
  /** A game-wide row saved by the admin at `ADMIN_ACTION_AT`. */
  static of(mode: SeedMode, value: bigint | null): SeedConfigRow {
    return {
      id: '5eed0000-0000-4000-8000-000000000001',
      gameId: 'hexa_lines',
      levelId: null,
      mode,
      value,
      updatedAt: ADMIN_ACTION_AT,
      updatedBy: ADMIN_ID,
    };
  }
}

/** A save the use case asked the store for. */
export interface SavedSeedConfig {
  readonly target: SeedTarget;
  readonly config: SeedConfig;
  readonly updatedBy: string;
}

/**
 * Fake `ISeedConfigStore`: answers the configs the scenario set up and
 * records every save, which it dates at `ADMIN_ACTION_AT`.
 */
class FakeSeedConfigStore implements ISeedConfigStore {
  readonly saved: SavedSeedConfig[] = [];

  constructor(
    private readonly games: ReadonlyMap<GameId, StoredSeedConfig>,
    private readonly levels: readonly LevelSeedConfig[],
  ) {}

  findForGame(gameId: GameId): Promise<StoredSeedConfig | null> {
    return Promise.resolve(this.games.get(gameId) ?? null);
  }

  listForLevels(): Promise<LevelSeedConfig[]> {
    return Promise.resolve([...this.levels]);
  }

  save(
    target: SeedTarget,
    config: SeedConfig,
    updatedBy: string,
  ): Promise<StoredSeedConfig> {
    this.saved.push({ target, config, updatedBy });
    return Promise.resolve({ config, updatedAt: ADMIN_ACTION_AT });
  }
}

/** What an admin asks for when configuring a seed. */
export interface SeedConfigRequest {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly config: SeedConfig;
}

/**
 * Testing API handle for the seed config (CU-15, CU-18): tests read or change
 * a config and observe the view and what was saved, never the wiring.
 */
export class SeedConfigScenario {
  constructor(
    private readonly store: FakeSeedConfigStore,
    private readonly levels: FakeLevelRepository,
  ) {}

  /** The admin `ADMIN_ID` changes a seed config. */
  whenConfiguring(request: SeedConfigRequest): Promise<SeedConfigView> {
    return new ConfigureSeedUseCase(this.store, this.levels).execute({
      updatedBy: ADMIN_ID,
      ...request,
    });
  }

  /** A device reads the seed config of a game. */
  whenGetting(gameId: GameId): Promise<SeedConfigView> {
    return new GetSeedConfigUseCase(this.store).execute(gameId);
  }

  /** Every save the use case asked the store for, in order. */
  savedConfigs(): readonly SavedSeedConfig[] {
    return this.store.saved;
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * the seed configs in ubiquitous language, hiding the fakes of the ports.
 */
export class SeedConfigTestBuilder {
  private readonly games = new Map<GameId, StoredSeedConfig>();
  private readonly levels: LevelSeedConfig[] = [];
  private readonly published = new Map<string, GameId>();

  /** A per-game config the admin saved. */
  givenGameConfig(gameId: GameId, stored: StoredSeedConfig): this {
    this.games.set(gameId, stored);
    return this;
  }

  /** A listed level whose config was saved. */
  givenLevelConfig(levelId: string, stored: StoredSeedConfig): this {
    this.levels.push({ levelId, stored });
    return this;
  }

  /** A listed level whose config was never saved. */
  givenUnconfiguredLevel(levelId: string): this {
    this.levels.push({ levelId, stored: null });
    return this;
  }

  givenPublishedLevel(gameId: GameId, levelId: string): this {
    this.published.set(levelId, gameId);
    return this;
  }

  build(): SeedConfigScenario {
    return new SeedConfigScenario(
      new FakeSeedConfigStore(this.games, this.levels),
      new FakeLevelRepository(this.published),
    );
  }
}
