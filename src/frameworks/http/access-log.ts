import type { LoggerService } from '@nestjs/common';
import type { Response } from 'express';

import { requestIdOf, RequestWithId } from './request-id';

/**
 * The one access log line of a request: request id, method, path, status
 * (`aborted` if the client went away first) and time since
 * `requestIdMiddleware` saw it (`?ms` if it never did). The
 * path drops the query string, and bodies and headers are never read, since
 * they may carry passwords or tokens (decision 22).
 */
export function accessLogLine(
  request: RequestWithId,
  status: number | 'aborted',
  now: number,
): string {
  const path = request.originalUrl.split('?')[0];
  const duration =
    request.startedAt === undefined ? '?' : String(now - request.startedAt);
  return `[${requestIdOf(request)}] ${request.method} ${path} ${status} ${duration}ms`;
}

/**
 * Writes the access log line of `request` when its response is over, with
 * the status actually sent. Only the first call for a request counts: a
 * request the interceptor saw and the exception filter answered (the
 * handler, or sending its result, failed) still gets exactly one line.
 * Node emits `close` once the response is sent or the client went away;
 * `writableFinished` tells the two apart.
 */
export function logAccessWhenDone(
  request: RequestWithId,
  response: Response,
  logger: LoggerService,
  now: () => number,
): void {
  if (request.accessLogScheduled) {
    return;
  }
  request.accessLogScheduled = true;
  response.once('close', () => {
    const status = response.writableFinished ? response.statusCode : 'aborted';
    const line = accessLogLine(request, status, now());
    try {
      logger.log(line);
    } catch {
      // This listener runs outside any request, where a throw would be an
      // uncaught exception that stops the server: a lost log line is the
      // smaller harm.
    }
  });
}
