import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { Roles } from '../../../src/adapters/http/auth/roles.decorator';
import { RolesGuard } from '../../../src/adapters/http/auth/roles.guard';
import { ApplicationError } from '../../../src/application/errors/application-error';
import type { TokenClaims } from '../../../src/application/ports/token-service';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { TokenClaimsMother } from '../jwt-auth-guard/token-claims-mother';

class FakeController {
  @Roles('admin')
  adminOnly(this: void): void {}

  open(this: void): void {}
}

/** Testing API for the role assigned to a request and the route's access rule. */
export class RolesGuardTestAPI {
  private route: keyof FakeController = 'open';
  private role: TokenClaims['role'] | undefined;
  private allowed: boolean | undefined;
  private error: unknown;

  givenAnAdminOnlyRoute(): this {
    this.route = 'adminOnly';
    return this;
  }

  givenAnOpenRoute(): this {
    this.route = 'open';
    return this;
  }

  givenClaimsFor(role: TokenClaims['role']): this {
    this.role = role;
    return this;
  }

  givenNoClaims(): this {
    this.role = undefined;
    return this;
  }

  whenTheRouteIsGuarded(): this {
    const claims =
      this.role === 'admin'
        ? TokenClaimsMother.anAdmin({ userId: 'u1', username: 'ana' })
        : this.role === 'player'
          ? TokenClaimsMother.aPlayer({ userId: 'u2', username: 'bob' })
          : undefined;
    const request = { claims };
    // The guard only reads the handler, its class and the request's claims.
    const context = {
      getHandler: () => FakeController.prototype[this.route],
      getClass: () => FakeController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    try {
      this.allowed = new RolesGuard(new Reflector()).canActivate(context);
    } catch (error) {
      this.error = error;
    }
    return this;
  }

  thenTheRequestIsAllowed(): this {
    expect(this.error).toBeUndefined();
    expect(this.allowed).toBe(true);
    return this;
  }

  thenTheRequestIsForbidden(): this {
    expectApplicationError(this.error, 'forbidden', 'insufficient role');
    return this;
  }

  thenTheRequestIsUnauthorized(): this {
    expect(this.error).toBeInstanceOf(ApplicationError);
    expect(this.error).toMatchObject({ kind: 'unauthorized' });
    return this;
  }
}
