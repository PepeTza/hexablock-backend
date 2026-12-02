import {
  BadRequestException,
  HttpException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { isRecord } from '../../domain/level/json-shape';

/** Largest body the parsers accept; more is a `413` (api-contracts §1). */
export const BODY_SIZE_LIMIT = '100kb';

/** The `type` the body parsers give a body that is not valid JSON. */
export const MALFORMED_BODY_TYPE = 'entity.parse.failed';

/** The `type` the body parsers give a body over `BODY_SIZE_LIMIT`. */
export const TOO_LARGE_BODY_TYPE = 'entity.too.large';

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
 * The parsers mark each error with a `type`; `CONTRACT_ERRORS` maps each
 * client-caused type to a fixed message, never the parser's own text, and
 * any other error passes on (#91).
 */
export function translateBodyParserErrors(
  error: unknown,
  _request: Request,
  _response: Response,
  next: NextFunction,
): void {
  next(toContractError(error));
}

/**
 * Table-driven dispatch: a new parser error is one more entry, not one more
 * branch. Types and statuses come from `body-parser` 2 and `raw-body` 3;
 * their `stream.*` errors are server faults and stay `500`.
 */
const CONTRACT_ERRORS: ReadonlyMap<string, () => HttpException> = new Map([
  [MALFORMED_BODY_TYPE, () => new BadRequestException(MALFORMED_JSON_MESSAGE)],
  [
    TOO_LARGE_BODY_TYPE,
    () => new PayloadTooLargeException(PAYLOAD_TOO_LARGE_MESSAGE),
  ],
  [
    'charset.unsupported',
    () => new UnsupportedMediaTypeException('Unsupported charset'),
  ],
  [
    'encoding.unsupported',
    () => new UnsupportedMediaTypeException('Unsupported content encoding'),
  ],
  [
    'parameters.too.many',
    () => new PayloadTooLargeException('Too many parameters'),
  ],
  [
    'querystring.parse.rangeError',
    () => new BadRequestException('Form body too deeply nested'),
  ],
  ['request.aborted', () => new BadRequestException('Request aborted')],
  [
    'request.size.invalid',
    () => new BadRequestException('Request size does not match Content-Length'),
  ],
]);

function toContractError(error: unknown): unknown {
  const type = isRecord(error) ? error.type : undefined;
  const contractError =
    typeof type === 'string' ? CONTRACT_ERRORS.get(type) : undefined;
  return contractError === undefined ? error : contractError();
}
