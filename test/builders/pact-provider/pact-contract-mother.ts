/** The password of both contract accounts, as the client's contract sends it. */
const CONTRACT_PASSWORD = 's3cretPass';

/** The credentials of an account the contract's provider states create. */
export interface PactAccount {
  readonly username: string;
  readonly password: string;
}

export interface PactLinesProgress {
  readonly gameId: 'hexa-lines';
  readonly bestScore: number;
  readonly levels: [];
}

/**
 * Object Mother: the data the client's Pact contract names (client
 * `test/builders/api-contract-mother.ts`). The provider states create it, so
 * a change here needs the twin client PR. Every method returns a new value,
 * so a test can never change another's.
 */
export class PactContractMother {
  /** The player whose credentials and token the contract sends. */
  static player(overrides: Partial<PactAccount> = {}): PactAccount {
    return PactContractMother.buildAccount({
      username: 'pact_player',
      password: CONTRACT_PASSWORD,
      ...overrides,
    });
  }

  /** The admin who publishes the Sort level the contract downloads. */
  static admin(overrides: Partial<PactAccount> = {}): PactAccount {
    return PactContractMother.buildAccount({
      username: 'pact_admin',
      password: CONTRACT_PASSWORD,
      ...overrides,
    });
  }

  /** The `sessionId` of the contract's score, accepted only the first time. */
  static scoreSessionId(): string {
    return '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f';
  }

  /**
   * The Hexa Lines progress the contract pushes and pulls (client
   * `ApiContractMother.linesProgress()`), as the API's request body.
   */
  static linesProgress(): PactLinesProgress {
    return { gameId: 'hexa-lines', bestScore: 900, levels: [] };
  }

  private static buildAccount(data: PactAccount): PactAccount {
    return { username: data.username, password: data.password };
  }
}
