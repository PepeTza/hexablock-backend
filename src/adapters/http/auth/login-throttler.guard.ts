import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import {
  normalizeIp,
  ThrottlerGuard,
  type ThrottlerRequest,
} from '@nestjs/throttler';

import { isRecord } from '../../../domain/level/json-shape';
import { MAX_USERNAME_LENGTH } from '../../../domain/user/username';
import { LOGIN_IP_RATE_LIMIT } from './auth-rate-limit';

/** Headers the per-IP check writes when it lets an attempt through. */
const RATE_LIMIT_HEADERS = ['Limit', 'Remaining', 'Reset'] as const;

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
 * throttled route (register and scores too). Both use the same throttler
 * name, so the `ip:` and `user:` tracker prefixes are what keep the two
 * counters apart in the store.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    // Each check throws the 429 `ThrottlerException` when its limit is hit.
    // The per-IP block lasts as long as its window, like the other limits.
    await super.handleRequest({
      ...request,
      limit: LOGIN_IP_RATE_LIMIT.limit,
      ttl: LOGIN_IP_RATE_LIMIT.ttl,
      blockDuration: LOGIN_IP_RATE_LIMIT.ttl,
      getTracker: (req) => `ip:${this.ipOf(req)}`,
    });
    // The answer reports only the per-username counter (api-contracts §1);
    // without this, a per-username 429 would carry the per-IP numbers.
    const res = request.context.switchToHttp().getResponse<Response>();
    for (const name of RATE_LIMIT_HEADERS) {
      res.removeHeader(`${this.headerPrefix}-${name}`);
    }
    return super.handleRequest(request);
  }

  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const { body } = req;
    // Lower-cased like `Username`, so "Ronald" and "ronald" share a counter.
    // Cut to the longest valid name, so longer variants of a name share its
    // counter; the per-IP limit caps how many counters one IP can create.
    const username =
      isRecord(body) && typeof body.username === 'string'
        ? body.username.toLowerCase().slice(0, MAX_USERNAME_LENGTH)
        : '';
    return Promise.resolve(`user:${this.ipOf(req)}:${username}`);
  }

  /**
   * The client's IP, with IPv6 grouped by subnet as the library does for the
   * other limits: one client controls a whole /64 and could otherwise change
   * address on every attempt.
   */
  private ipOf(req: Record<string, unknown>): string {
    return typeof req.ip === 'string'
      ? normalizeIp(req.ip, this.ipv6SubnetPrefix)
      : 'unknown-ip';
  }
}
