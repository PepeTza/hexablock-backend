import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { isRecord } from '../../domain/level/json-shape';

/** The fixed message of a body that is not valid JSON (api-contracts §1). */
export const MALFORMED_JSON_MESSAGE = 'Malformed JSON body';

/** The fixed message of a body over the parser's size limit. */
export const PAYLOAD_TOO_LARGE_MESSAGE = 'Payload too large';

/**
 * Express error middleware, registered right after the body parsers. It
 * turns their errors into the contract's errors before Nest sees them:
 * Nest would otherwise send the raw `JSON.parse` text, which can echo the
 * caller's input, and answer a too-large body with a `500` (decision 22).
 * Express knows it is an error handler because it takes four parameters.
 * The parsers mark each error with a `type`; any other error passes on.
 */
export function translateBodyParserErrors(
  error: unknown,
  _request: Request,
  _response: Response,
  next: NextFunction,
): void {
  next(toContractError(error));
}

function toContractError(error: unknown): unknown {
  const type = isRecord(error) ? error.type : undefined;
  if (type === 'entity.parse.failed') {
    return new BadRequestException(MALFORMED_JSON_MESSAGE);
  }
  if (type === 'entity.too.large') {
    return new PayloadTooLargeException(PAYLOAD_TOO_LARGE_MESSAGE);
  }
  return error;
}
