import { JwtService } from '@nestjs/jwt';
import { JwtTokenService } from '../../../src/adapters/security/jwt-token-service';
import type { TokenClaims } from '../../../src/application/ports/token-service';
import { expectApplicationError } from '../fakes/application-error-assertions';
import { TokenClaimsMother } from '../jwt-auth-guard/token-claims-mother';

const SECRET = 'test-secret-that-is-at-least-32-chars';

type TokenCondition =
  | 'expired'
  | 'tampered'
  | 'signed_with_another_secret'
  | 'carrying_an_unknown_role'
  | 'missing_expiry'
  | 'signed_with_an_unexpected_algorithm'
  | 'carrying_a_string_payload'
  | 'malformed';

/** Testing API for token signing and verification through the real adapter. */
export class JwtTokenServiceTestAPI {
  private condition: TokenCondition = 'malformed';
  private validityMinutes = 60;
  private payload: unknown;
  private claims: TokenClaims | undefined;
  private expiresAt: Date | undefined;
  private error: unknown;

  givenASessionValidFor(minutes: number): this {
    this.validityMinutes = minutes;
    return this;
  }

  givenAnInvalidToken(condition: TokenCondition): this {
    this.condition = condition;
    return this;
  }

  async whenTheTokenIsIssued(): Promise<this> {
    const jwt = new JwtService({ secret: SECRET });
    const service = new JwtTokenService(jwt);
    this.expiresAt = new Date(Date.now() + this.validityMinutes * 60_000);
    try {
      const token = await service.issue(
        TokenClaimsMother.aPlayer(),
        this.expiresAt,
      );
      this.payload = jwt.decode(token);
      this.claims = await service.verify(token);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  async whenTheTokenIsVerified(): Promise<this> {
    const jwt = new JwtService({ secret: SECRET });
    const service = new JwtTokenService(jwt);
    const token = await this.buildInvalidToken(jwt, service);
    try {
      this.claims = await service.verify(token);
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenTheTokenContainsTheSessionClaims(): this {
    const claims = TokenClaimsMother.aPlayer();
    if (this.expiresAt === undefined)
      throw new Error('No session was prepared');
    expect(this.error).toBeUndefined();
    expect(this.claims).toEqual(claims);
    expect(this.payload).toMatchObject({
      sub: claims.userId,
      username: claims.username,
      role: claims.role,
      exp: Math.floor(this.expiresAt.getTime() / 1000),
    });
    return this;
  }

  thenTheTokenIsUnauthorized(): this {
    expectApplicationError(
      this.error,
      'unauthorized',
      'invalid or expired token',
    );
    expect(this.claims).toBeUndefined();
    return this;
  }

  private async buildInvalidToken(
    jwt: JwtService,
    service: JwtTokenService,
  ): Promise<string> {
    const claims = TokenClaimsMother.aPlayer();
    const expiry = new Date(Date.now() + 3_600_000);
    const payload = {
      sub: claims.userId,
      username: claims.username,
      role: claims.role,
    };
    const exp = Math.floor(expiry.getTime() / 1000);
    switch (this.condition) {
      case 'expired':
        return service.issue(claims, new Date(Date.now() - 60_000));
      case 'tampered':
        return (await service.issue(claims, expiry)) + 'x';
      case 'signed_with_another_secret':
        return new JwtTokenService(
          new JwtService({ secret: 'another-secret-of-at-least-32-chars' }),
        ).issue(claims, expiry);
      case 'carrying_an_unknown_role':
        return jwt.signAsync({ ...payload, role: 'superuser', exp });
      case 'missing_expiry':
        return jwt.signAsync(payload);
      case 'signed_with_an_unexpected_algorithm':
        return jwt.signAsync({ ...payload, exp }, { algorithm: 'HS384' });
      case 'carrying_a_string_payload':
        return jwt.signAsync(claims.userId);
      case 'malformed':
        return 'not-a-token';
    }
  }
}
