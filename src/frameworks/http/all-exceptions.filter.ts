import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { LoggerService } from '@nestjs/common';
import type { Response } from 'express';

import { toErrorResponse } from '../../adapters/http/errors/error-response';
import { accessLogLine } from './access-log';
import { requestIdOf, RequestWithId } from './request-id';

/**
 * Aspect: centralised error handling. Catches every error of every route,
 * answers with the contract's error body and keeps the full detail of
 * unexpected errors in the server log only (decision 22). Controllers and
 * use cases need no try/catch for this.
 *
 * It also writes the access log line of every failed request, including the
 * ones a guard, the body parser or the router rejects before any interceptor
 * runs (#50).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly logger: LoggerService = new Logger('HTTP'),
    private readonly now: () => number = Date.now,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();

    const body = toErrorResponse(exception, requestIdOf(request));

    if (body.statusCode >= 500) {
      this.logger.error(
        `[${body.requestId}] Unexpected error: ${describe(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }
    this.logger.log(accessLogLine(request, body.statusCode, this.now()));
    response.status(body.statusCode).json(body);
  }
}

function describe(exception: unknown): string {
  return exception instanceof Error ? exception.message : String(exception);
}
