import {
  CallHandler,
  ExecutionContext,
  Logger,
  LoggerService,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable } from 'rxjs';

import { logAccessWhenDone } from './access-log';
import type { RequestWithId } from './request-id';

/**
 * Aspect: request logging. Schedules the access log line of every request
 * that reaches a handler, so no controller logs by hand; the line is written
 * when the response is over, with the status actually sent. A request
 * stopped earlier (a guard, the body parser, an unknown route) never gets
 * here: `AllExceptionsFilter` schedules its line instead.
 */
export class RequestLoggingInterceptor implements NestInterceptor {
  constructor(
    private readonly logger: LoggerService = new Logger('HTTP'),
    private readonly now: () => number = Date.now,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    logAccessWhenDone(
      http.getRequest<RequestWithId>(),
      http.getResponse<Response>(),
      this.logger,
      this.now,
    );
    return next.handle();
  }
}
