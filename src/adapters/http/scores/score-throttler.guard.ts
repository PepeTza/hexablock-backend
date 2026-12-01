import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

import { isRecord } from '../../../domain/level/json-shape';

/**
 * Aspect (guard): rate limit of `POST /scores`, counted per player
 * (api-contracts §1, rate limits), so players sharing an IP do not block
 * each other. Runs after `JwtAuthGuard`, which sets the claims it reads.
 */
@Injectable()
export class ScoreThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    return Promise.resolve(`user:${playerId(req.claims) ?? 'anonymous'}`);
  }
}

/** The `userId` of the claims `JwtAuthGuard` attached, or `null`. */
function playerId(claims: unknown): string | null {
  return isRecord(claims) && typeof claims.userId === 'string'
    ? claims.userId
    : null;
}
