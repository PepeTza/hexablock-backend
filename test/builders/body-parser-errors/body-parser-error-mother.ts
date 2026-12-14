const PARSER_FAILURES = {
  malformed_json: {
    type: 'entity.parse.failed',
    status: 400,
    message: `Unexpected token '}', "{"password":}" is not valid JSON`,
  },
  too_large: {
    type: 'entity.too.large',
    status: 413,
    message: 'request entity too large',
  },
  unsupported_charset: {
    type: 'charset.unsupported',
    status: 415,
    message: 'unsupported charset "LATIN1"',
  },
  unsupported_encoding: {
    type: 'encoding.unsupported',
    status: 415,
    message: 'unsupported content encoding "compress"',
  },
  too_many_fields: {
    type: 'parameters.too.many',
    status: 413,
    message: 'too many parameters',
  },
  aborted_upload: {
    type: 'request.aborted',
    status: 400,
    message: 'request aborted',
  },
  size_mismatch: {
    type: 'request.size.invalid',
    status: 400,
    message: 'request size did not match content length',
  },
  too_deeply_nested: {
    type: 'querystring.parse.rangeError',
    status: 400,
    message: 'The input exceeded the depth',
  },
  unreadable_stream: {
    type: 'stream.not.readable',
    status: 500,
    message: 'stream is not readable',
  },
} as const;

export type FailureKind = keyof typeof PARSER_FAILURES | 'unrelated_error';

/** Object Mother for the raw errors Express forwards to the middleware. */
export class BodyParserErrorMother {
  static aFailure(kind: FailureKind = 'malformed_json'): Error {
    return BodyParserErrorMother.build(kind);
  }

  private static build(kind: FailureKind): Error {
    if (kind === 'unrelated_error') return new Error('socket hang up');
    const { type, status, message } = PARSER_FAILURES[kind];
    const error =
      kind === 'malformed_json' ? new SyntaxError(message) : new Error(message);
    return Object.assign(error, { type, status });
  }
}
