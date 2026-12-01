import type { ExecutionContext } from '@nestjs/common';

import { ApplicationError } from '../../src/application/errors/application-error';
import { INVALID_TOKEN_MESSAGE } from '../../src/application/errors/auth-messages';
import type {
  ITokenService,
  TokenClaims,
} from '../../src/application/ports/token-service';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../../src/adapters/http/auth/jwt-auth.guard';

/** Claims of the player whose token the tests treat as valid. */
export const PLAYER_CLAIMS: TokenClaims = {
  userId: 'user-1',
  username: 'ronald_g',
  role: 'player',
};

/** The error the guard and the token service answer for any bad token. */
export const INVALID_TOKEN = new ApplicationError(
  'unauthorized',
  INVALID_TOKEN_MESSAGE,
);

/** Fake `ITokenService`: accepts only the tokens it was given. */
class FakeTokenVerifier implements ITokenService {
  constructor(private readonly valid: ReadonlyMap<string, TokenClaims>) {}

  issue(): Promise<string> {
    return Promise.reject(new Error('not used by JwtAuthGuard'));
  }

  verify(token: string): Promise<TokenClaims> {
    const claims = this.valid.get(token);
    return claims ? Promise.resolve(claims) : Promise.reject(INVALID_TOKEN);
  }
}

/** What one guarded request produced. */
export interface GuardedRequest {
  /** Resolves to `true` when the guard lets the request through. */
  readonly allowed: Promise<boolean>;
  /** The request, so a test can read the claims the guard attached. */
  readonly request: AuthenticatedRequest;
}

export class JwtAuthGuardScenario {
  constructor(private readonly guard: JwtAuthGuard) {}

  /** Runs the guard on a request with this `Authorization` header, if any. */
  whenGuarding(authorization?: string): GuardedRequest {
    const headers = authorization === undefined ? {} : { authorization };
    // Test fake: only the fields JwtAuthGuard reads.
    const request = { headers } as unknown as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { allowed: this.guard.canActivate(context), request };
  }
}

/** Builder: a `JwtAuthGuard` with a fake token service. */
export class JwtAuthGuardTestBuilder {
  private readonly valid = new Map<string, TokenClaims>();

  givenValidToken(token: string, claims: TokenClaims = PLAYER_CLAIMS): this {
    this.valid.set(token, claims);
    return this;
  }

  build(): JwtAuthGuardScenario {
    return new JwtAuthGuardScenario(
      new JwtAuthGuard(new FakeTokenVerifier(this.valid)),
    );
  }
}
