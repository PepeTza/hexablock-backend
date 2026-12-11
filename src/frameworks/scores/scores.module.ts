import { Module } from '@nestjs/common';

import { ScoresController } from '../../adapters/http/scores/scores.controller';
import { PrismaLevelRepository } from '../../adapters/persistence/prisma-level-repository';
import { PrismaScoreRepository } from '../../adapters/persistence/prisma-score-repository';
import { SystemClock } from '../../adapters/system-clock';
import type { IBoardConfigStore } from '../../application/ports/board-config-store';
import type { ILevelRepository } from '../../application/ports/level-repository';
import type { IScoreRepository } from '../../application/ports/score-repository';
import { SubmitScoreUseCase } from '../../application/use-cases/submit-score.use-case';
import { PlausibilityPolicies } from '../../domain/score/plausibility-policy';
import { AuthModule } from '../auth/auth.module';
import { BoardConfigModule } from '../board/board-config.module';
import { BOARD_CONFIG_STORE } from '../board/board.tokens';
import { createPlausibilityPolicies } from './plausibility-policies.factory';
import { PrismaService } from '../prisma/prisma.service';
import { SCORE_LEVEL_REPOSITORY, SCORE_REPOSITORY } from './scores.tokens';

/**
 * Wires `POST /scores`: each port gets its Prisma adapter, the plausibility
 * strategy of each game is chosen here (RN-39), and the use case is built
 * with `useFactory`. Imports `AuthModule` for the JWT guard and
 * `BoardConfigModule` for the configured board sizes (#47).
 */
@Module({
  imports: [AuthModule, BoardConfigModule],
  controllers: [ScoresController],
  providers: [
    {
      provide: SCORE_REPOSITORY,
      useFactory: (prisma: PrismaService): IScoreRepository =>
        new PrismaScoreRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: SCORE_LEVEL_REPOSITORY,
      useFactory: (prisma: PrismaService): ILevelRepository =>
        new PrismaLevelRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: PlausibilityPolicies,
      useFactory: createPlausibilityPolicies,
    },
    {
      provide: SubmitScoreUseCase,
      useFactory: (
        scores: IScoreRepository,
        levels: ILevelRepository,
        boards: IBoardConfigStore,
        plausibility: PlausibilityPolicies,
      ) =>
        new SubmitScoreUseCase(
          scores,
          levels,
          boards,
          new SystemClock(),
          plausibility,
        ),
      inject: [
        SCORE_REPOSITORY,
        SCORE_LEVEL_REPOSITORY,
        BOARD_CONFIG_STORE,
        PlausibilityPolicies,
      ],
    },
  ],
})
export class ScoresModule {}
