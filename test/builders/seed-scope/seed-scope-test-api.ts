import type { GameId } from '../../../src/domain/game/game-id';
import { SeedConfig } from '../../../src/domain/seed/seed-config';
import {
  DEFAULT_SEED_CONFIG,
  type SeedScope,
  seedScopeOf,
} from '../../../src/domain/seed/seed-scope';

/**
 * Testing API: where a game keeps its seed config, and the config nobody
 * configured (RN-05). `given` records the game; `when` asks for its seed
 * scope or reads the default config; `then` checks the answer.
 */
export class SeedScopeTestAPI {
  private game: GameId = 'hexa-lines';
  private scope: SeedScope | null | undefined = undefined;
  private config: SeedConfig | null = null;

  // GIVEN
  givenTheGame(gameId: GameId): this {
    this.game = gameId;
    return this;
  }

  // WHEN
  whenItsSeedScopeIsAsked(): this {
    this.scope = seedScopeOf(this.game);
    return this;
  }

  whenNobodyConfiguredTheSeed(): this {
    this.config = DEFAULT_SEED_CONFIG;
    return this;
  }

  // THEN
  thenTheSeedIsPerGame(): this {
    expect(this.theScope()).toBe('game');
    return this;
  }

  thenTheSeedIsPerLevel(): this {
    expect(this.theScope()).toBe('level');
    return this;
  }

  thenThereIsNoSeed(): this {
    expect(this.theScope()).toBeNull();
    return this;
  }

  thenTheSeedIsRandom(): this {
    if (this.config === null) {
      throw new Error('call whenNobodyConfiguredTheSeed first');
    }
    expect(this.config.equals(SeedConfig.random())).toBe(true);
    return this;
  }

  private theScope(): SeedScope | null {
    if (this.scope === undefined) {
      throw new Error('call whenItsSeedScopeIsAsked first');
    }
    return this.scope;
  }
}
