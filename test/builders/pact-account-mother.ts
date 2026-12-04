/** The credentials of an account the contract's provider states create. */
export interface PactAccount {
  readonly username: string;
  readonly password: string;
}

/**
 * Object Mother (Testing API): the data the client's Pact contract names
 * (client `test/builders/api-contract-mother.ts`). The provider states
 * create it, so a change here needs the twin client PR. Every method returns
 * a new value, so a test can never change another's.
 */
export class PactAccountMother {
  /** The player whose credentials and token the contract sends. */
  static player(): PactAccount {
    return { username: 'pact_player', password: 's3cretPass' };
  }

  /** The admin who publishes the Sort level the contract downloads. */
  static admin(): PactAccount {
    return { username: 'pact_admin', password: 's3cretPass' };
  }

  /** The `sessionId` of the contract's score, accepted only the first time. */
  static scoreSessionId(): string {
    return '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f';
  }
}
