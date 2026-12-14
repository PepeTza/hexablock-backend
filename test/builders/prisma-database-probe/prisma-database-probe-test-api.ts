import {
  PrismaDatabaseProbe,
  type RawQueryClient,
} from '../../../src/adapters/persistence/prisma-database-probe';

type QueryOutcome = 'succeeds' | 'fails' | 'times out';

/** Testing API for the probe with a query that responds, fails, or stays pending. */
export class PrismaDatabaseProbeTestAPI {
  private outcome: QueryOutcome = 'succeeds';
  private reachable: boolean | undefined;
  private error: unknown;

  givenTheQuery(outcome: QueryOutcome): this {
    this.outcome = outcome;
    return this;
  }

  async whenTheDatabaseIsProbed(): Promise<this> {
    const outcome = this.outcome;
    const fake = {
      $queryRaw: () => {
        switch (outcome) {
          case 'succeeds':
            return Promise.resolve([{ ok: 1 }]);
          case 'fails':
            return Promise.reject(new Error('connection refused'));
          case 'times out':
            return new Promise<unknown>(() => undefined);
        }
      },
    };
    try {
      this.reachable = await new PrismaDatabaseProbe(
        fake as unknown as RawQueryClient,
        outcome === 'times out' ? 10 : undefined,
      ).isReachable();
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenTheDatabaseIsReachable(expected: boolean): this {
    expect(this.error).toBeUndefined();
    expect(this.reachable).toBe(expected);
    return this;
  }
}
