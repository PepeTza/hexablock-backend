import type { ExecutionContext } from '@nestjs/common';

import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../../../src/adapters/http/auth/jwt-auth.guard';
import { ApplicationError } from '../../../src/application/errors/application-error';
import type {
  ITokenService,
  TokenClaims,
} from '../../../src/application/ports/token-service';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { TokenClaimsMother } from './token-claims-mother';

const VALID_TOKEN = 'good-token';
const INVALID_TOKEN_MESSAGE = 'invalid or expired token';

const AUTHORIZATION_HEADERS = {
  bearer: `Bearer ${VALID_TOKEN}`,
  lowercase_bearer: `bearer ${VALID_TOKEN}`,
  uppercase_bearer: `BEARER ${VALID_TOKEN}`,
  basic: `Basic ${VALID_TOKEN}`,
  token_only: VALID_TOKEN,
  scheme_only: 'Bearer',
  trailing_space: `Bearer ${VALID_TOKEN} `,
  extra_segment: `Bearer ${VALID_TOKEN} extra`,
};

type AuthorizationHeader = keyof typeof AUTHORIZATION_HEADERS;

/** Verifies only the token the scenario issues. */
class FakeTokenVerifier implements ITokenService {
  constructor(private readonly validClaims: TokenClaims | undefined) {}

  issue(): Promise<string> {
    return Promise.reject(new Error('JwtAuthGuard does not issue tokens'));
  }

  verify(token: string): Promise<TokenClaims> {
    return token === VALID_TOKEN && this.validClaims !== undefined
      ? Promise.resolve(this.validClaims)
      : Promise.reject(
          new ApplicationError('unauthorized', INVALID_TOKEN_MESSAGE),
        );
  }
}

/** Testing API for the result and request state after authentication. */
export class JwtAuthGuardTestAPI {
  private validToken = false;
  private header: AuthorizationHeader | undefined;
  private request: AuthenticatedRequest | undefined;
  private allowed: boolean | undefined;
  private error: unknown;

  givenAValidToken(): this {
    this.validToken = true;
    return this;
  }

  givenAnAuthorizationHeader(header: AuthorizationHeader): this {
    this.header = header;
    return this;
  }

  givenNoAuthorizationHeader(): this {
    this.header = undefined;
    return this;
  }

  async whenTheRequestIsGuarded(): Promise<this> {
    const headers =
      this.header === undefined
        ? {}
        : { authorization: AUTHORIZATION_HEADERS[this.header] };
    // The guard only reads the authorization header and writes the claims.
    const request = { headers } as unknown as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    this.request = request;

    const tokens = new FakeTokenVerifier(
      this.validToken ? TokenClaimsMother.aPlayer() : undefined,
    );
    try {
      this.allowed = await new JwtAuthGuard(tokens).canActivate(context);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  thenThePlayerClaimsAreAttached(): this {
    expect(this.error).toBeUndefined();
    expect(this.allowed).toBe(true);
    expect(this.request?.claims).toEqual(TokenClaimsMother.aPlayer());
    return this;
  }

  thenTheRequestIsRejectedWithoutClaims(): this {
    expectApplicationError(this.error, 'unauthorized', INVALID_TOKEN_MESSAGE);
    expect(this.request?.claims).toBeUndefined();
    return this;
  }
}
