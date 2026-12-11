import { ApiProperty } from '@nestjs/swagger';
import {
  Validate,
  type ValidationArguments,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

import {
  BoardConfig,
  MAX_BOARD_RADIUS,
  MIN_BOARD_RADIUS,
} from '../../../domain/board/board-config';

/**
 * The radius is an integer from MIN_BOARD_RADIUS to MAX_BOARD_RADIUS
 * (api-contracts §8). The rule lives in `BoardConfig.parse`; this only
 * reports it in the contract's validation format.
 */
@ValidatorConstraint({ name: 'boardRadius' })
class BoardRadiusRule implements ValidatorConstraintInterface {
  validate(radius: unknown): boolean {
    return BoardConfig.parse(radius).ok;
  }

  defaultMessage(args: ValidationArguments): string {
    const parsed = BoardConfig.parse(args.value);
    return parsed.ok ? 'invalid board config' : parsed.error;
  }
}

/** Body of `PUT /board-config/{gameId}` (api-contracts §8). */
export class BoardConfigRequest {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_BOARD_RADIUS,
    maximum: MAX_BOARD_RADIUS,
    example: 3,
  })
  @Validate(BoardRadiusRule)
  readonly radius!: number;
}
