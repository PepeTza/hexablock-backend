import type { NestExpressApplication } from '@nestjs/platform-express';

import { PactProviderWorld } from '../builders/pact-provider-e2e-builder';
import { createTestApp } from '../create-test-app';

/**
 * Provider side of the Pact contract (D-05, decision 13): Pact replays every
 * interaction the client recorded against the real API and its test
 * database, and fails if an answer breaks the shape the client needs. The
 * contract file is copied unchanged from the client's `pacts/`; the provider
 * states live in the Testing API (`test/builders/pact-provider-e2e-builder.ts`).
 */
describe('Pact contract of hexablock-client', () => {
  let app: NestExpressApplication;
  let provider: PactProviderWorld;

  beforeAll(async () => {
    app = await createTestApp();
    provider = new PactProviderWorld(app);
  });

  afterAll(async () => {
    // If setup failed part way, let that error show instead of a new one.
    if (provider !== undefined) await provider.cleanUp();
    if (app !== undefined) await app.close();
  });

  it('should_satisfy_every_interaction_when_the_client_contract_is_replayed', async () => {
    // Arrange
    await provider.givenTheClientContract();

    // Act
    await provider.whenItIsReplayed();

    // Assert
    provider.thenEveryInteractionIsSatisfied();
  }, 60_000);
});
