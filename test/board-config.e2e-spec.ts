import { BoardConfigE2eTestAPI } from './builders/board-config-e2e/board-config-e2e-test-api';
import type { BoardConfigPayload } from './builders/board-config-e2e/board-config-payload-mother';

describe('Board config (e2e)', () => {
  let api: BoardConfigE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_the_radius_2_board_with_null_updated_at_when_never_configured', async () => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenReadingBoardConfig('hexa-merge');

    // Then
    api.thenItReturnsDefaultMergeRadiusWithNullUpdatedAt();
  });

  it('should_create_then_update_the_board_and_record_the_admin_when_an_admin_puts_it', async () => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenCreatingThenUpdatingMergeBoard(3, 6);

    // Then
    api.thenTheBoardWasCreatedUpdatedAndRecordedForTheAdmin(3, 6);
  });

  it('should_return_401_when_putting_without_a_token', async () => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenPuttingBoardConfig('hexa-merge', { radius: 3 });

    // Then
    api.thenTheStatusIs(401);
  });

  it('should_return_403_when_a_player_puts_a_board', async () => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAPlayer();

    // When
    await api.whenPuttingBoardConfig('hexa-merge', { radius: 3 });

    // Then
    api.thenTheStatusIs(403);
  });

  it.each<[string, BoardConfigPayload]>([
    ['the radius is above the range', { radius: 7 }],
    ['the radius is below the range', { radius: 1 }],
    ['the radius is a decimal', { radius: 2.5 }],
    ['the radius is a string', { radius: '3' }],
    ['the radius is missing', {}],
  ])('should_return_400_with_the_radius_rule_when_%s', async (_case, body) => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPuttingBoardConfig('hexa-merge', body);

    // Then
    api.thenItReturnsBadRequestWithTheRadiusRule();
  });

  it.each([
    ['hexa-sort, which has no board config', 'hexa-sort'],
    ['an unknown game', 'tetris'],
  ])('should_return_400_when_reading_%s', async (_case, gameId) => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAnonymousCaller();

    // When
    await api.whenReadingBoardConfig(gameId);

    // Then
    api.thenTheStatusIs(400);
  });

  it.each([
    ['hexa-sort, which has no board config', 'hexa-sort'],
    ['an unknown game', 'tetris'],
  ])('should_return_400_when_putting_%s', async (_case, gameId) => {
    // Given
    api = new BoardConfigE2eTestAPI().givenAnAdmin();

    // When
    await api.whenPuttingBoardConfig(gameId, { radius: 3 });

    // Then
    api.thenTheStatusIs(400);
  });
});
