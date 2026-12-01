import { requestIdOf, RequestWithId } from './request-id';

/**
 * The one access log line of a request: request id, method, path, status
 * and time since `requestIdMiddleware` saw it. The path drops the query
 * string, and bodies and headers are never read, since they may carry
 * passwords or tokens (decision 22).
 */
export function accessLogLine(
  request: RequestWithId,
  statusCode: number,
  now: number,
): string {
  const path = request.originalUrl.split('?')[0];
  const duration = now - (request.startedAt ?? now);
  return `[${requestIdOf(request)}] ${request.method} ${path} ${statusCode} ${duration}ms`;
}
