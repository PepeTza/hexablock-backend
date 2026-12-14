import type { IDatabaseProbe } from '../../../src/application/ports/database-probe';
import {
  CheckHealthUseCase,
  type HealthReport,
} from '../../../src/application/use-cases/check-health.use-case';

class FakeDatabaseProbe implements IDatabaseProbe {
  constructor(private readonly reachable: boolean) {}

  isReachable(): Promise<boolean> {
    return Promise.resolve(this.reachable);
  }
}

/** Testing API for the health report and its database availability condition. */
export class HealthCheckTestAPI {
  private reachable = true;
  private report: HealthReport | null = null;
  private error: unknown = null;

  givenTheDatabaseIsReachable(reachable: boolean): this {
    this.reachable = reachable;
    return this;
  }

  async whenTheHealthIsChecked(): Promise<this> {
    try {
      this.report = await new CheckHealthUseCase(
        new FakeDatabaseProbe(this.reachable),
      ).execute();
    } catch (error: unknown) {
      this.error = error;
    }
    return this;
  }

  thenTheDatabaseStatusIs(status: 'ok' | 'down'): this {
    expect(this.error).toBeNull();
    expect(this.report).toEqual({ database: status });
    return this;
  }
}
