import type { ApplicationErrorKind } from '../../../src/application/errors/application-error';
import type {
  ISeedConfigStore,
  LevelSeedConfig,
  SeedTarget,
  StoredSeedConfig,
} from '../../../src/application/ports/seed-config-store';
import { ConfigureSeedUseCase } from '../../../src/application/use-cases/configure-seed.use-case';
import {
  GetSeedConfigUseCase,
  type SeedConfigView,
} from '../../../src/application/use-cases/get-seed-config.use-case';
import type { GameId } from '../../../src/domain/game/game-id';
import {
  SeedConfig,
  type SeedMode,
} from '../../../src/domain/seed/seed-config';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { SeedConfigMother } from './seed-config-mother';

const ADMIN_ID = 'admin-1';
const ADMIN_ACTION_AT = new Date('2026-11-24T10:00:00.000Z');

interface ConfigData {
  readonly mode: SeedMode;
  readonly value?: number;
}

interface ConfiguredLevel extends ConfigData {
  readonly gameId: GameId;
  readonly level: SeedLevelName;
  readonly configured: boolean;
}

type SeedLevelName = 'A' | 'B';
const LEVEL_IDS: Record<SeedLevelName, string> = { A: 'level-1', B: 'level-2' };
type ConfigTargetLevel = SeedLevelName | 'unknown';

class InMemorySeedConfigStore implements ISeedConfigStore {
  private readonly games = new Map<GameId, StoredSeedConfig>();
  private readonly levels: { gameId: GameId; config: LevelSeedConfig }[] = [];
  private readonly saved = new Map<string, StoredSeedConfig>();

  seedGame(gameId: GameId, stored: StoredSeedConfig): void {
    this.games.set(gameId, stored);
  }

  seedLevel(
    gameId: GameId,
    levelId: string,
    stored: StoredSeedConfig | null,
  ): void {
    this.levels.push({ gameId, config: { levelId, stored } });
  }

  findForGame(gameId: GameId): Promise<StoredSeedConfig | null> {
    return Promise.resolve(this.games.get(gameId) ?? null);
  }

  listForLevels(gameId: GameId): Promise<LevelSeedConfig[]> {
    return Promise.resolve(
      this.levels
        .filter((level) => level.gameId === gameId)
        .map((level) => level.config),
    );
  }

  save(
    target: SeedTarget,
    config: SeedConfig,
    updatedBy: string,
  ): Promise<StoredSeedConfig> {
    const stored = { config, updatedAt: ADMIN_ACTION_AT };
    const key = this.keyOf(target);
    this.saved.set(key, stored);
    if (target.levelId === null) this.games.set(target.gameId, stored);
    else this.seedLevel(target.gameId, target.levelId, stored);
    this.lastSavedBy = updatedBy;
    return Promise.resolve(stored);
  }

  lastSavedBy: string | null = null;

  savedFor(target: SeedTarget): StoredSeedConfig | null {
    return this.saved.get(this.keyOf(target)) ?? null;
  }

  savedCount(): number {
    return this.saved.size;
  }

  private keyOf(target: SeedTarget): string {
    return `${target.gameId}:${target.levelId ?? 'game'}`;
  }
}

/** Testing API for reading and configuring game and level seed settings. */
export class SeedSettingsTestAPI {
  private store: InMemorySeedConfigStore | null = null;
  private readonly publishedLevels: { gameId: GameId; level: SeedLevelName }[] =
    [];
  private readonly storedGameConfigs: { gameId: GameId; data: ConfigData }[] =
    [];
  private readonly storedLevelConfigs: {
    gameId: GameId;
    level: SeedLevelName;
    data: ConfigData | null;
  }[] = [];
  private readonly configuredLevels: ConfiguredLevel[] = [];
  private readGame: GameId = 'hexa-merge';
  private writeTarget: SeedTarget = { gameId: 'hexa-lines', levelId: null };
  private writeConfig: ConfigData = { mode: 'fixed', value: 42 };
  private view: SeedConfigView | null = null;
  private error: unknown = null;

  // GIVEN
  givenGameToRead(gameId: GameId): this {
    this.readGame = gameId;
    return this;
  }

  givenStoredGameConfig(gameId: GameId, mode: SeedMode, value?: number): this {
    this.storedGameConfigs.push({ gameId, data: { mode, value } });
    return this;
  }

  givenAStoredLevelConfig(
    gameId: GameId,
    level: SeedLevelName,
    mode: SeedMode,
    value?: number,
  ): this {
    this.configuredLevels.push({
      gameId,
      level,
      mode,
      value,
      configured: true,
    });
    this.storedLevelConfigs.push({ gameId, level, data: { mode, value } });
    return this;
  }

  givenAnUnconfiguredLevel(gameId: GameId, level: SeedLevelName): this {
    this.configuredLevels.push({
      gameId,
      level,
      mode: 'random',
      configured: false,
    });
    this.storedLevelConfigs.push({ gameId, level, data: null });
    return this;
  }

  givenGameToConfigure(gameId: GameId, mode: SeedMode, value?: number): this {
    return this.givenConfigTarget(gameId, null, mode, value);
  }

  givenLevelToConfigure(
    gameId: GameId,
    level: SeedLevelName,
    mode: SeedMode,
    value?: number,
  ): this {
    return this.givenConfigTarget(gameId, level, mode, value);
  }

  givenConfigTarget(
    gameId: GameId,
    level: ConfigTargetLevel | null,
    mode: SeedMode,
    value?: number,
  ): this {
    this.writeTarget = {
      gameId,
      levelId:
        level === null
          ? null
          : level === 'unknown'
            ? 'level-404'
            : LEVEL_IDS[level],
    };
    this.writeConfig = { mode, value };
    return this;
  }

  givenPublishedLevel(gameId: GameId, level: SeedLevelName): this {
    this.publishedLevels.push({ gameId, level });
    return this;
  }

  // WHEN
  async whenTheSeedConfigIsRead(): Promise<this> {
    this.prepareStore();
    try {
      this.view = await new GetSeedConfigUseCase(this.requiredStore()).execute(
        this.readGame,
      );
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheAdminConfiguresTheSeed(): Promise<this> {
    this.prepareStore();
    const published = new Map(
      this.publishedLevels.map(({ gameId, level }) => [
        LEVEL_IDS[level],
        gameId,
      ]),
    );
    const levels = new InMemoryLevelRepository(published);
    try {
      this.view = await new ConfigureSeedUseCase(
        this.requiredStore(),
        levels,
      ).execute({
        updatedBy: ADMIN_ID,
        ...this.writeTarget,
        config: this.configOf(this.writeConfig),
      });
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  // THEN
  thenTheDefaultRandomConfigIsReturned(): this {
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      scope: 'game',
      gameId: this.readGame,
      entry: { config: SeedConfigMother.random(), updatedAt: null },
    });
    return this;
  }

  thenTheStoredGameConfigIsReturned(value: number): this {
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      scope: 'game',
      gameId: this.readGame,
      entry: {
        config: SeedConfigMother.fixed(value),
        updatedAt: ADMIN_ACTION_AT,
      },
    });
    return this;
  }

  thenTheLevelConfigsAreReturned(): this {
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      scope: 'level',
      gameId: this.readGame,
      levels: this.configuredLevels
        .filter(({ gameId }) => gameId === this.readGame)
        .map(({ level, mode, value, configured }) => ({
          levelId: LEVEL_IDS[level],
          config:
            mode === 'fixed'
              ? SeedConfigMother.fixed(value)
              : SeedConfigMother.random(),
          updatedAt: configured ? ADMIN_ACTION_AT : null,
        })),
    });
    return this;
  }

  thenTheGameConfigWasSaved(mode: SeedMode, value?: number): this {
    expect(this.requiredStore().savedCount()).toBe(1);
    const config = this.configOf({ mode, value });
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      scope: 'game',
      gameId: this.writeTarget.gameId,
      entry: { config, updatedAt: ADMIN_ACTION_AT },
    });
    expect(this.requiredStore().savedFor(this.writeTarget)).toEqual({
      config,
      updatedAt: ADMIN_ACTION_AT,
    });
    expect(this.requiredStore().lastSavedBy).toBe(ADMIN_ID);
    return this;
  }

  thenTheLevelConfigWasSaved(level: SeedLevelName): this {
    expect(this.requiredStore().savedCount()).toBe(1);
    const levelId = LEVEL_IDS[level];
    const config = this.configOf(this.writeConfig);
    expect(this.error).toBeNull();
    expect(this.view).toEqual({
      scope: 'level',
      gameId: this.writeTarget.gameId,
      levels: [{ levelId, config, updatedAt: ADMIN_ACTION_AT }],
    });
    expect(this.requiredStore().savedFor(this.writeTarget)).toEqual({
      config,
      updatedAt: ADMIN_ACTION_AT,
    });
    expect(this.requiredStore().lastSavedBy).toBe(ADMIN_ID);
    return this;
  }

  thenTheConfigIsRejectedAs(kind: ApplicationErrorKind, message: string): this {
    expect(this.view).toBeNull();
    expectApplicationError(this.error, kind, message);
    expect(this.requiredStore().savedCount()).toBe(0);
    return this;
  }

  private storedConfig(data: ConfigData): StoredSeedConfig {
    return { config: this.configOf(data), updatedAt: ADMIN_ACTION_AT };
  }

  private configOf(data: ConfigData): SeedConfig {
    return data.mode === 'fixed'
      ? SeedConfigMother.fixed(data.value)
      : SeedConfigMother.random();
  }

  private prepareStore(): void {
    if (this.store !== null) return;
    this.store = new InMemorySeedConfigStore();
    for (const { gameId, data } of this.storedGameConfigs)
      this.store.seedGame(gameId, this.storedConfig(data));
    for (const { gameId, level, data } of this.storedLevelConfigs)
      this.store.seedLevel(
        gameId,
        LEVEL_IDS[level],
        data === null ? null : this.storedConfig(data),
      );
  }

  private requiredStore(): InMemorySeedConfigStore {
    if (this.store === null)
      throw new Error('The seed config fake is not ready');
    return this.store;
  }
}
