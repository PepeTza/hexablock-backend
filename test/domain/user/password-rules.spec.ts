import { PasswordTestAPI } from '../../builders/user/password-test-api';

const TOO_SHORT = 'password must have at least 8 characters';
const TOO_LONG = 'password must be at most 72 bytes in UTF-8';

describe('checkPassword', () => {
  it('should_accept_the_password_when_it_has_exactly_8_characters', () => {
    // Given
    const password = new PasswordTestAPI().givenAPasswordOfCharacters(8);

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsAccepted();
  });

  it('should_reject_the_password_when_it_has_7_characters', () => {
    // Given
    const password = new PasswordTestAPI().givenAPasswordOfCharacters(7);

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsRejectedWith(TOO_SHORT);
  });

  it('should_reject_the_password_when_4_emojis_take_8_utf16_units', () => {
    // Given: '😀' is one character but two UTF-16 units, so `.length` is 8.
    const password = new PasswordTestAPI().givenAPasswordOfCharacters(4, '😀');

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsRejectedWith(TOO_SHORT);
  });

  it('should_accept_the_password_when_8_emojis_take_32_bytes', () => {
    // Given
    const password = new PasswordTestAPI().givenAPasswordOfCharacters(8, '😀');

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsAccepted();
  });

  it('should_accept_the_password_when_it_has_exactly_72_bytes', () => {
    // Given: 'ñ' takes 2 bytes in UTF-8, so 36 of them take 72.
    const password = new PasswordTestAPI().givenAPasswordOfCharacters(36, 'ñ');

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsAccepted();
  });

  it('should_reject_the_password_when_it_has_73_bytes_in_37_characters', () => {
    // Given: 36 × 'ñ' (72 bytes) plus one 'a'.
    const password = new PasswordTestAPI().givenThePassword(
      `${'ñ'.repeat(36)}a`,
    );

    // When
    password.whenItIsChecked();

    // Then
    password.thenItIsRejectedWith(TOO_LONG);
  });
});
