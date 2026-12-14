import { PactProviderTestAPI } from '../builders/pact-provider/pact-provider-test-api';

/**
 * Provider side of the Pact contract (D-05, decision 13): Pact replays every
 * interaction the client recorded against the real API and its test
 * database, and fails if an answer breaks the shape the client needs. The
 * contract file is copied unchanged from the client's `pacts/`; the provider
 * states live in the Testing API (`test/builders/pact-provider/pact-provider-test-api.ts`).
 */
describe('Pact contract of hexablock-client', () => {
  let api: PactProviderTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_satisfy_every_interaction_when_the_client_contract_is_replayed', async () => {
    // Given
    api = new PactProviderTestAPI().givenTheClientContract();

    // When
    await api.whenItIsReplayed();

    // Then
    api.thenEveryInteractionIsSatisfied();
  }, 60_000);
});
