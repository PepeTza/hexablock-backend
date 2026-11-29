import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

import type { LeaderboardView } from '../../../application/use-cases/get-leaderboard.use-case';
import { GAME_IDS, type GameId } from '../../../domain/game/game-id';

export class LeaderboardQuery {
  @ApiProperty({
    required: false,
    format: 'uuid',
    description:
      'A level of hexa-fit or hexa-sort; not allowed for the other games',
  })
  @IsOptional()
  @IsUUID()
  readonly levelId?: string;
}

export class LeaderboardEntryResponse {
  @ApiProperty({ example: 1 })
  readonly rank!: number;

  @ApiProperty({ example: 'ana' })
  readonly username!: string;

  @ApiProperty({ example: 15230 })
  readonly score!: number;

  @ApiProperty({
    example: '2026-11-09T14:10:00Z',
    description:
      'When the score was reached; for the sum of levels, the latest level',
  })
  readonly achievedAt!: string;
}

export class LeaderboardPositionResponse {
  @ApiProperty({ example: 17 })
  readonly rank!: number;

  @ApiProperty({ example: 8120 })
  readonly score!: number;
}

export class LeaderboardResponse {
  @ApiProperty({ enum: GAME_IDS, example: 'hexa-fit' })
  readonly gameId!: GameId;

  @ApiProperty({ type: String, nullable: true, format: 'uuid', example: null })
  readonly levelId!: string | null;

  @ApiProperty({ type: [LeaderboardEntryResponse], description: 'Top 50' })
  readonly entries!: LeaderboardEntryResponse[];

  @ApiProperty({
    type: LeaderboardPositionResponse,
    nullable: true,
    description: 'null when the player has no score in this table',
  })
  readonly me!: LeaderboardPositionResponse | null;

  @ApiProperty({ example: '2026-11-10T22:05:00Z' })
  readonly generatedAt!: string;
}

export function toLeaderboardResponse(
  view: LeaderboardView,
): LeaderboardResponse {
  return {
    gameId: view.gameId,
    levelId: view.levelId,
    entries: view.entries.map((entry) => ({
      rank: entry.rank,
      username: entry.username,
      score: entry.score,
      achievedAt: entry.achievedAt.toISOString(),
    })),
    me: view.me === null ? null : { rank: view.me.rank, score: view.me.score },
    generatedAt: view.generatedAt.toISOString(),
  };
}
