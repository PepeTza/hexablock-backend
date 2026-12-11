import { UserTestAPI } from '../../builders/user/user-test-api';

describe('User', () => {
  it('should_create_a_player_when_a_user_registers', () => {
    // Given
    const account = new UserTestAPI().givenAPlayer();

    // When
    account.whenTheAccountIsBuilt();

    // Then
    account.thenItIsANewPlayer('ronald_g');
  });

  it('should_keep_the_stored_role_when_restoring_a_user', () => {
    // Given
    const account = new UserTestAPI().givenAStoredAdmin();

    // When
    account.whenTheAccountIsBuilt();

    // Then
    account.thenItKeepsItsStoredIdentity('admin_1', 'admin');
  });

  it('should_reject_the_user_when_the_password_hash_is_empty', () => {
    // Given
    const account = new UserTestAPI().givenAPlayer().givenNoPasswordHash();

    // When
    account.whenTheAccountIsBuilt();

    // Then
    account.thenItIsRefusedWith('A user needs a password hash');
  });
});

describe('Username.parse', () => {
  it('should_return_a_failure_when_the_username_breaks_the_format', () => {
    // Given: too short to be a username (decision 21).
    const name = new UserTestAPI().givenTheTypedName('ab');

    // When
    name.whenTheNameIsParsed();

    // Then: a value, not an exception.
    name.thenTheNameIsRefusedWith(
      'username must be 3-20 characters: ASCII letters, digits and underscore',
    );
  });

  it('should_return_the_lower_cased_username_when_the_format_holds', () => {
    // Given
    const name = new UserTestAPI().givenTheTypedName('Ronald_G');

    // When
    name.whenTheNameIsParsed();

    // Then
    name.thenTheUsernameIs('ronald_g');
  });
});
