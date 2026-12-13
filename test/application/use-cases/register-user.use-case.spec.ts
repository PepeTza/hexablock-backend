import { ApplicationError } from '../../../src/application/errors/application-error';
import { AuthTestBuilder } from '../../builders/auth-test-builder';

const INVALID_USERNAME =
  'username must be 3-20 characters: ASCII letters, digits and underscore';

describe('RegisterUserUseCase', () => {
  it('should_return_a_session_when_registering_a_new_username', async () => {
    // Arrange
    const auth = new AuthTestBuilder().build();

    // Act
    const session = await auth.whenRegistering('Ronald_G', 's3cretPass');

    // Assert
    expect(session.accessToken).toBe('token-1');
    expect(session.user).toEqual({
      id: 'user-1',
      username: 'ronald_g',
      role: 'player',
    });
  });

  it('should_store_only_the_hash_when_registering', async () => {
    // Arrange
    const auth = new AuthTestBuilder().build();

    // Act
    await auth.whenRegistering('ronald_g', 's3cretPass');

    // Assert
    expect(auth.storedUsers()[0]?.passwordHash).toBe('hashed:s3cretPass');
  });

  it.each(['exactly8', 'ñ'.repeat(36), '❤️'.repeat(4)])(
    'should_register_when_the_password_is_at_a_limit_of_the_rule (%s)',
    async (password) => {
      // Arrange: 8 characters, 72 bytes in UTF-8, and 8 code points with
      // variation selectors.
      const auth = new AuthTestBuilder().build();

      // Act
      await auth.whenRegistering('ronald_g', password);

      // Assert
      expect(auth.storedUsers()[0]?.passwordHash).toBe(`hashed:${password}`);
    },
  );

  it('should_throw_conflict_when_the_username_is_taken', async () => {
    // Arrange
    const auth = new AuthTestBuilder()
      .givenPlayer('ronald_g', 's3cretPass')
      .build();

    // Act
    const again = auth.whenRegistering('RONALD_G', 'otherPass1');

    // Assert
    await expect(again).rejects.toEqual(
      new ApplicationError('conflict', 'username already taken'),
    );
  });

  it('should_expire_the_token_90_days_after_now', async () => {
    // Arrange
    const auth = new AuthTestBuilder().build();
    const in90Days = new Date('2027-02-20T10:00:00.000Z');

    // Act
    const session = await auth.whenRegistering('ronald_g', 's3cretPass');

    // Assert
    expect(session.expiresAt).toEqual(in90Days);
    expect(auth.issuedTokens()[0]).toEqual({
      claims: { userId: 'user-1', username: 'ronald_g', role: 'player' },
      expiresAt: in90Days,
    });
  });

  it('should_lowercase_the_username_when_registering_with_capitals', async () => {
    // Arrange
    const auth = new AuthTestBuilder().build();

    // Act
    const session = await auth.whenRegistering('Ronald_G', 's3cretPass');

    // Assert
    expect(session.user.username).toBe('ronald_g');
    expect(auth.storedUsers()[0]?.username.value).toBe('ronald_g');
  });

  it.each(['abc', 'a'.repeat(20)])(
    'should_register_when_the_username_has_exactly_3_or_20_characters (%s)',
    async (username) => {
      // Arrange
      const auth = new AuthTestBuilder().build();

      // Act
      const session = await auth.whenRegistering(username, 's3cretPass');

      // Assert
      expect(session.user.username).toBe(username);
      expect(auth.storedUsers()).toHaveLength(1);
    },
  );

  it.each(['ab', 'a'.repeat(21)])(
    'should_reject_registration_when_the_username_is_shorter_than_3_or_longer_than_20 (%s)',
    async (username) => {
      // Arrange
      const auth = new AuthTestBuilder().build();

      // Act
      const register = auth.whenRegistering(username, 's3cretPass');

      // Assert
      await expect(register).rejects.toEqual(
        new ApplicationError('invalid', INVALID_USERNAME),
      );
      expect(auth.storedUsers()).toHaveLength(0);
    },
  );

  // The Kelvin sign (U+212A) becomes the ASCII 'k' when lower-cased, so the
  // rule must be checked before lower-casing, not after.
  it.each(['ronald g', 'ronald-g', 'peña', 'ronald!', 'Kenneth'])(
    'should_reject_registration_when_the_username_has_characters_other_than_letters_digits_or_underscore (%s)',
    async (username) => {
      // Arrange
      const auth = new AuthTestBuilder().build();

      // Act
      const register = auth.whenRegistering(username, 's3cretPass');

      // Assert
      await expect(register).rejects.toEqual(
        new ApplicationError('invalid', INVALID_USERNAME),
      );
      expect(auth.storedUsers()).toHaveLength(0);
    },
  );

  it.each([
    ['short12', 'password must have at least 8 characters'],
    ['😀😀😀😀', 'password must have at least 8 characters'],
    ['a'.repeat(73), 'password must be at most 72 bytes in UTF-8'],
  ])(
    'should_reject_registration_without_hashing_when_the_password_breaks_the_rule (%s)',
    async (password, message) => {
      // Arrange
      const auth = new AuthTestBuilder().build();

      // Act
      const register = auth.whenRegistering('ronald_g', password);

      // Assert
      await expect(register).rejects.toEqual(
        new ApplicationError('invalid', message),
      );
      expect(auth.storedUsers()).toHaveLength(0);
    },
  );
});
