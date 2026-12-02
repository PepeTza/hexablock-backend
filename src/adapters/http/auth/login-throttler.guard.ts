import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';

import { isRecord } from '../../../domain/level/json-shape';
import { MAX_USERNAME_LENGTH } from '../../../domain/user/username';
import { LOGIN_IP_RATE_LIMIT } from './auth-rate-limit';

/**
 * Aspect (guard): rate limits of `POST /auth/login` (api-contracts §1, rate
 * limits). Two counters, both checked on every attempt:
 * - per IP, whatever the username, so one IP cannot try many accounts
 *   (password spraying);
 * - per username and IP, so one IP can try only 5 passwords a minute for one
 *   account, while players sharing an IP (the same Wi-Fi) do not block each
 *   other.
 * Both are checked in this one guard instead of a second named throttler,
 * because `@nestjs/throttler` applies every registered throttler to every
 * throttled route (register and scores too).
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    // Each check throws the 429 `ThrottlerException` when its limit is hit.
    await super.handleRequest({
      ...request,
      limit: LOGIN_IP_RATE_LIMIT.limit,
      ttl: LOGIN_IP_RATE_LIMIT.ttl,
      blockDuration: LOGIN_IP_RATE_LIMIT.ttl,
      getTracker: (req) => `ip:${ipOf(req)}`,
    });
    return super.handleRequest(request);
  }

  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const { body } = req;
    // Lower-cased like `Username`, so "Ronald" and "ronald" share a counter.
    // Cut to the longest valid name, so a huge name cannot fill the store
    // and every longer variant shares one counter.
    const username =
      isRecord(body) && typeof body.username === 'string'
        ? body.username.toLowerCase().slice(0, MAX_USERNAME_LENGTH)
        : '';
    return Promise.resolve(`user:${ipOf(req)}:${username}`);
  }
}

function ipOf(req: Record<string, unknown>): string {
  return typeof req.ip === 'string' ? req.ip : 'unknown-ip';
}
