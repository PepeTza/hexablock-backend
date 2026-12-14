import type { TokenClaims } from '../../../src/application/ports/token-service';
import { UserMother } from '../user/user-mother';

/** Object Mother for the identity attached to an authenticated request. */
export class TokenClaimsMother {
  static aPlayer(overrides: Partial<TokenClaims> = {}): TokenClaims {
    const player = UserMother.aPlayer();
    return this.build({
      userId: 'user-1',
      username: player.username,
      role: 'player',
      ...overrides,
    });
  }

  static anAdmin(overrides: Partial<TokenClaims> = {}): TokenClaims {
    const admin = UserMother.anAdmin();
    return this.build({
      userId: 'user-2',
      username: admin.username,
      role: 'admin',
      ...overrides,
    });
  }

  private static build(claims: TokenClaims): TokenClaims {
    if (!claims.userId.trim() || !claims.username.trim()) {
      throw new Error('Token claims require a user ID and username');
    }
    return { ...claims };
  }
}
