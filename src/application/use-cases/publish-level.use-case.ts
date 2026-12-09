import {
  LevelDefinition,
  type LevelDefinitionProps,
  type LevelRejection,
} from '../../domain/level/level-definition';
import type { LevelSpecValidators } from '../../domain/level/level-spec-validator';
import {
  ApplicationError,
  type ApplicationErrorKind,
} from '../errors/application-error';
import type { ILevelCatalog, PublishedLevel } from '../ports/level-catalog';

/** The `gameId` of the path, the body, and the admin the guards checked. */
export type PublishLevelInput = LevelDefinitionProps;

/** A wrong request is `invalid`; a spec the server cannot accept is not. */
const KIND_OF: Readonly<
  Record<LevelRejection['reason'], ApplicationErrorKind>
> = {
  game: 'invalid',
  seed: 'invalid',
  schema: 'unprocessable',
  spec: 'unprocessable',
};

/**
 * CU-17: publishes a level at the end of its game's order. The level's own
 * rules live in `LevelDefinition`; this use case only coordinates it with
 * the catalog. The server only checks the format (api-contracts §6);
 * whether the level can be won is checked by the admin panel and the game
 * (D-16).
 */
export class PublishLevelUseCase {
  constructor(
    private readonly catalog: ILevelCatalog,
    private readonly validators: LevelSpecValidators,
  ) {}

  async execute(input: PublishLevelInput): Promise<PublishedLevel> {
    const level = LevelDefinition.propose(input, this.validators);
    if (!level.ok) {
      throw new ApplicationError(
        KIND_OF[level.error.reason],
        level.error.message,
      );
    }
    return this.catalog.publish(level.value);
  }
}
