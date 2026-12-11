import { Module } from '@nestjs/common';

import { BoardConfigController } from '../../adapters/http/board/board-config.controller';
import { PrismaBoardConfigStore } from '../../adapters/persistence/prisma-board-config-store';
import type { IBoardConfigStore } from '../../application/ports/board-config-store';
import { ConfigureBoardUseCase } from '../../application/use-cases/configure-board.use-case';
import { GetBoardConfigUseCase } from '../../application/use-cases/get-board-config.use-case';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { BOARD_CONFIG_STORE } from './board.tokens';

/**
 * Wires the board config endpoints (api-contracts §8). Exports the store,
 * so a module that imports this one reads the same board sizes.
 */
@Module({
  // The guards of PUT need the token service.
  imports: [AuthModule],
  controllers: [BoardConfigController],
  providers: [
    {
      provide: BOARD_CONFIG_STORE,
      useFactory: (prisma: PrismaService): IBoardConfigStore =>
        new PrismaBoardConfigStore(prisma),
      inject: [PrismaService],
    },
    {
      provide: GetBoardConfigUseCase,
      useFactory: (store: IBoardConfigStore) =>
        new GetBoardConfigUseCase(store),
      inject: [BOARD_CONFIG_STORE],
    },
    {
      provide: ConfigureBoardUseCase,
      useFactory: (store: IBoardConfigStore) =>
        new ConfigureBoardUseCase(store),
      inject: [BOARD_CONFIG_STORE],
    },
  ],
  exports: [BOARD_CONFIG_STORE],
})
export class BoardConfigModule {}
