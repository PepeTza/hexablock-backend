import {
  CallHandler,
  ExecutionContext,
  Logger,
  LoggerService,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable, tap } from 'rxjs';

import { accessLogLine } from './access-log';
import type { RequestWithId } from './request-id';

/**
 * Aspect: request logging. Writes the access log line of every request a
 * handler answers, so no controller logs by hand. A failed request, whether
 * the handler threw or a guard, the body parser or the router stopped it
 * first, ends in `AllExceptionsFilter`, which writes its line instead.
 */
export class RequestLoggingInterceptor implements NestInterceptor {
  constructor(
    private readonly logger: LoggerService = new Logger('HTTP'),
    private readonly now: () => number = Date.now,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();

    return next.handle().pipe(
      tap(() => {
        this.logger.log(
          accessLogLine(request, response.statusCode, this.now()),
        );
      }),
    );
  }
}
