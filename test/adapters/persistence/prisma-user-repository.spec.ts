import { PrismaUserRepositoryTestAPI } from '../../builders/prisma-user-repository/prisma-user-repository-test-api';

describe('PrismaUserRepository', () => {
  it('should_return_the_stored_user_with_its_id_when_created', async () => {
    // Given
    const api = new PrismaUserRepositoryTestAPI().givenAFreeUsername();

    // When
    await api.whenTheUserIsCreated();

    // Then
    api.thenThePlayerIsStored();
  });

  it('should_reject_with_conflict_when_prisma_reports_a_duplicate_username', async () => {
    // Given
    const api = new PrismaUserRepositoryTestAPI().givenTheUsernameIsTaken();

    // When
    await api.whenTheUserIsCreated();

    // Then
    api.thenTheDuplicateIsRejectedWithoutChangingTheUser();
  });

  it('should_find_a_user_by_name_and_by_id_when_stored', async () => {
    // Given
    const api = new PrismaUserRepositoryTestAPI().givenAStoredPlayer();

    // When
    await api.whenTheUserIsLookedUp();

    // Then
    api.thenThePlayerCanBeFoundBothWays();
  });
});
