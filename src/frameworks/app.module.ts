import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import { REGISTER_RATE_LIMIT } from '../adapters/http/auth/auth-rate-limit';
import { AuthModule } from './auth/auth.module';
import { BoardConfigModule } from './board/board-config.module';
import { validateEnvironment } from './config/environment';
import { HealthModule } from './health/health.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { LevelsModule } from './levels/levels.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProgressModule } from './progress/progress.module';
import { ScoresModule } from './scores/scores.module';
import { SeedConfigModule } from './seed/seed-config.module';

/** Root module: every feature module of the API is imported here. */
@Module({
  imports: [
    // Reads `.env` and the process variables once; the API does not start
    // if `validateEnvironment` rejects them.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    // Rate-limit counters, used only by routes that apply a throttler guard.
    // Every throttled route states its own limit with `@Throttle`; this
    // default only fills the required option.
    // In memory: fine for one instance.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ...REGISTER_RATE_LIMIT }],
      errorMessage: 'too many requests',
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    ProgressModule,
    LevelsModule,
    ScoresModule,
    SeedConfigModule,
    BoardConfigModule,
    LeaderboardModule,
  ],
})
export class AppModule {}
