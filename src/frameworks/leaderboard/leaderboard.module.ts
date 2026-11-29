import { Module } from '@nestjs/common';

import { LeaderboardController } from '../../adapters/http/leaderboard/leaderboard.controller';
import { PrismaLeaderboardRepository } from '../../adapters/persistence/prisma-leaderboard-repository';
import { PrismaLevelRepository } from '../../adapters/persistence/prisma-level-repository';
import { SystemClock } from '../../adapters/system-clock';
import type { IClock } from '../../application/ports/clock';
import type { ILeaderboardRepository } from '../../application/ports/leaderboard-repository';
import type { ILevelRepository } from '../../application/ports/level-repository';
import { GetLeaderboardUseCase } from '../../application/use-cases/get-leaderboard.use-case';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  LEADERBOARD_CLOCK,
  LEADERBOARD_LEVEL_REPOSITORY,
  LEADERBOARD_REPOSITORY,
} from './leaderboard.tokens';

/**
 * Wires `GET /leaderboard`: each port gets its adapter and the use case is
 * built with `useFactory`. Imports `AuthModule` for the JWT guard.
 */
@Module({
  imports: [AuthModule],
  controllers: [LeaderboardController],
  providers: [
    {
      provide: LEADERBOARD_REPOSITORY,
      useFactory: (prisma: PrismaService): ILeaderboardRepository =>
        new PrismaLeaderboardRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: LEADERBOARD_LEVEL_REPOSITORY,
      useFactory: (prisma: PrismaService): ILevelRepository =>
        new PrismaLevelRepository(prisma),
      inject: [PrismaService],
    },
    { provide: LEADERBOARD_CLOCK, useClass: SystemClock },
    {
      provide: GetLeaderboardUseCase,
      useFactory: (
        repository: ILeaderboardRepository,
        levels: ILevelRepository,
        clock: IClock,
      ) => new GetLeaderboardUseCase(repository, levels, clock),
      inject: [
        LEADERBOARD_REPOSITORY,
        LEADERBOARD_LEVEL_REPOSITORY,
        LEADERBOARD_CLOCK,
      ],
    },
  ],
})
export class LeaderboardModule {}
