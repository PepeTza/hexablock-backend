import type { GameId } from '../../../src/domain/game/game-id';
import {
  type ILevelSpecValidator,
  LevelSpecValidators,
} from '../../../src/domain/level/level-spec-validator';
import { LevelSpecValidatorMother } from './level-spec-validator-mother';

interface ValidatorKey {
  readonly gameId: GameId;
  readonly schemaVersion: number;
}

/**
 * Testing API: the registry of level spec validators, looked up by game and
 * schema version. `given` records which validators the composition root
 * registers; `when` builds the registry (and looks one up); `then` reads
 * what was found or why the registry was refused.
 */
export class LevelSpecValidatorsTestAPI {
  private readonly keys: ValidatorKey[] = [];
  private registered: readonly ILevelSpecValidator[] = [];
  private found: {
    readonly validator: ILevelSpecValidator | undefined;
  } | null = null;
  private error: unknown = null;

  // GIVEN
  givenAValidatorFor(gameId: GameId, schemaVersion: number): this {
    this.keys.push({ gameId, schemaVersion });
    return this;
  }

  // WHEN
  whenTheValidatorsAreRegistered(): this {
    try {
      this.registry();
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  whenLookingFor(gameId: GameId, schemaVersion: number): this {
    this.found = { validator: this.registry().find(gameId, schemaVersion) };
    return this;
  }

  // THEN
  thenItFindsTheValidatorFor(gameId: GameId, schemaVersion: number): this {
    const expected = this.registered.find(
      (validator) =>
        validator.gameId === gameId &&
        validator.schemaVersion === schemaVersion,
    );
    expect(expected).toBeDefined();
    expect(this.lookup()).toBe(expected);
    return this;
  }

  thenNothingIsFound(): this {
    expect(this.lookup()).toBeUndefined();
    return this;
  }

  thenTheRegistryIsRefusedWith(message: string): this {
    expect(this.error).toBeInstanceOf(Error);
    expect((this.error as Error).message).toBe(message);
    return this;
  }

  private registry(): LevelSpecValidators {
    this.registered = this.keys.map((key) =>
      LevelSpecValidatorMother.aValidator(key),
    );
    return new LevelSpecValidators(this.registered);
  }

  private lookup(): ILevelSpecValidator | undefined {
    if (this.found === null) {
      throw new Error('call whenLookingFor first');
    }
    return this.found.validator;
  }
}
