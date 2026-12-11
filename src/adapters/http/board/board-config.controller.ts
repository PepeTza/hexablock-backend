import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApplicationError } from '../../../application/errors/application-error';
import { INVALID_TOKEN_MESSAGE } from '../../../application/errors/auth-messages';
import { ConfigureBoardUseCase } from '../../../application/use-cases/configure-board.use-case';
import { GetBoardConfigUseCase } from '../../../application/use-cases/get-board-config.use-case';
import { GAME_IDS, type GameId } from '../../../domain/game/game-id';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ErrorResponseDto } from '../errors/error-response.dto';
import { ParseGameIdPipe } from '../progress/parse-game-id.pipe';
import {
  GameBoardConfigResponse,
  toBoardConfigBody,
} from './board-config-response.dto';
import { BoardConfigRequest } from './board-config.dto';

/** Translates the board config endpoints (api-contracts §8). */
@ApiTags('board-config')
@Controller('board-config')
export class BoardConfigController {
  constructor(
    private readonly getBoardConfig: GetBoardConfigUseCase,
    private readonly configureBoard: ConfigureBoardUseCase,
  ) {}

  /** Public: the board size a device uses for its next games. */
  @Get(':gameId')
  @ApiParam({ name: 'gameId', enum: GAME_IDS })
  @ApiOkResponse({ type: GameBoardConfigResponse })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Only hexa-merge has a board config',
  })
  async get(
    @Param('gameId', ParseGameIdPipe) gameId: GameId,
  ): Promise<GameBoardConfigResponse> {
    return toBoardConfigBody(await this.getBoardConfig.execute(gameId));
  }

  /** An admin sets the board size; it applies from the next game started. */
  @Put(':gameId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiParam({ name: 'gameId', enum: GAME_IDS })
  @ApiOkResponse({ type: GameBoardConfigResponse })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Radius out of range or not hexa-merge',
  })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'Not an admin' })
  async configure(
    @Req() request: AuthenticatedRequest,
    @Param('gameId', ParseGameIdPipe) gameId: GameId,
    @Body() body: BoardConfigRequest,
  ): Promise<GameBoardConfigResponse> {
    if (!request.claims) {
      throw new ApplicationError('unauthorized', INVALID_TOKEN_MESSAGE);
    }
    const view = await this.configureBoard.execute({
      updatedBy: request.claims.userId,
      gameId,
      radius: body.radius,
    });
    return toBoardConfigBody(view);
  }
}
