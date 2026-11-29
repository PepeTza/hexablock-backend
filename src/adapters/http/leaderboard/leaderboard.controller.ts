import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApplicationError } from '../../../application/errors/application-error';
import { INVALID_TOKEN_MESSAGE } from '../../../application/errors/auth-messages';
import { GetLeaderboardUseCase } from '../../../application/use-cases/get-leaderboard.use-case';
import { GAME_IDS, type GameId } from '../../../domain/game/game-id';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/jwt-auth.guard';
import { ErrorResponseDto } from '../errors/error-response.dto';
import { ParseGameIdPipe } from '../progress/parse-game-id.pipe';
import {
  LeaderboardQuery,
  LeaderboardResponse,
  toLeaderboardResponse,
} from './leaderboard.dto';

/**
 * Translates `GET /leaderboard/{gameId}` (api-contracts §5) to the use case
 * and back. Needs a player session (RN-35), checked by the guard.
 */
@ApiTags('leaderboard')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'Missing, invalid or expired token',
})
@UseGuards(JwtAuthGuard)
@Controller('leaderboard')
export class LeaderboardController {
  constructor(private readonly getLeaderboard: GetLeaderboardUseCase) {}

  /** CU-14: the top 50 of a table and the player's own place. */
  @Get(':gameId')
  @ApiParam({ name: 'gameId', enum: GAME_IDS })
  @ApiOkResponse({ type: LeaderboardResponse })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'levelId is not a UUID or not allowed for the game',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'levelId is not a published level of the game',
  })
  async view(
    @Req() request: AuthenticatedRequest,
    @Param('gameId', ParseGameIdPipe) gameId: GameId,
    @Query() query: LeaderboardQuery,
  ): Promise<LeaderboardResponse> {
    if (!request.claims) {
      throw new ApplicationError('unauthorized', INVALID_TOKEN_MESSAGE);
    }
    const view = await this.getLeaderboard.execute({
      gameId,
      levelId: query.levelId ?? null,
      userId: request.claims.userId,
    });
    return toLeaderboardResponse(view);
  }
}
