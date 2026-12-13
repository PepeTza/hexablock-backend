import type { NewUser } from '../../../src/domain/user/user';
import { Username } from '../../../src/domain/user/username';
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

  it('should_create_an_admin_when_the_seed_creates_one', () => {
    // Given
    const account = new UserTestAPI().givenANewAdmin();

    // When
    account.whenTheAccountIsBuilt();

    // Then
    account.thenItIsANewAdmin('admin_1');
  });

  it.each([
    ['registered player', '', 'aPlayer'],
    ['registered player', '   ', 'aPlayer'],
    ['new admin', '', 'aNewAdmin'],
    ['new admin', '   ', 'aNewAdmin'],
    ['restored admin', '', 'anAdmin'],
    ['restored admin', '   ', 'anAdmin'],
  ] as const)(
    'should_reject_a_%s_when_the_password_hash_is_%j',
    (_case, passwordHash, kind) => {
      // Given (#125): empty and whitespace-only hashes are no hash.
      const account = new UserTestAPI()
        .givenAnAccountOfKind(kind)
        .givenThePasswordHash(passwordHash);

      // When
      account.whenTheAccountIsBuilt();

      // Then
      account.thenItIsRefusedWith('A user needs a password hash');
    },
  );

  it('should_not_compile_when_a_new_user_is_a_plain_object_literal', () => {
    // Given (#125): only User.register and User.createAdmin build a NewUser,
    // so an object of the same shape must not type-check. `npm run typecheck`
    // (CI) enforces this; ts-jest compiles without checking types.
    // @ts-expect-error a literal would skip the domain factories
    const literal: NewUser = {
      username: Username.create('ronald_g'),
      passwordHash: '',
      role: 'admin',
    };

    // Then: the line above fails to compile when NewUser is a plain shape.
    expect(literal.role).toBe('admin');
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
