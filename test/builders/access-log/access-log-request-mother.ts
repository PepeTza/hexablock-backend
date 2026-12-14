import type { RequestWithId } from '../../../src/frameworks/http/request-id';

export const ACCESS_LOG_REQUEST_ID = '6f1c2a9e-0000-4000-8000-000000000001';
export const PRIVATE_REQUEST_MARKERS = /super-secret|secret-token|remember/;

export type AccessLogRequest = Pick<
  RequestWithId,
  'method' | 'originalUrl' | 'requestId' | 'startedAt' | 'accessLogScheduled'
> & {
  headers: { authorization: string };
  body: { username: string; password: string };
};

type RequestOverrides = Partial<
  Pick<AccessLogRequest, 'method' | 'originalUrl' | 'startedAt'>
>;

/** Object Mother for an HTTP request with values that must stay out of the log. */
export class AccessLogRequestMother {
  static aRequest(overrides: RequestOverrides = {}): AccessLogRequest {
    return this.build(overrides);
  }

  private static build(overrides: RequestOverrides): AccessLogRequest {
    const {
      method = 'POST',
      originalUrl = '/api/v1/auth/login?remember=true',
      startedAt,
    } = overrides;
    if (!method.trim() || !originalUrl.startsWith('/')) {
      throw new Error('An access log request needs a method and a path');
    }
    return {
      method,
      originalUrl,
      requestId: ACCESS_LOG_REQUEST_ID,
      ...(startedAt === undefined ? {} : { startedAt }),
      headers: { authorization: 'Bearer secret-token' },
      body: { username: 'kenneth', password: 'super-secret' },
    };
  }
}
