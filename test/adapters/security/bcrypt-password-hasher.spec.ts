import { BcryptPasswordHasherTestAPI } from '../../builders/bcrypt-password-hasher/bcrypt-password-hasher-test-api';

describe('BcryptPasswordHasher', () => {
  it('should_match_only_the_original_password_when_hashed', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenPasswords(
      's3cretPass',
      's3cretPasS',
    );

    // When
    await api.whenTheOriginalAndVariantAreChecked();

    // Then
    api.thenOnlyTheOriginalMatches();
  });

  it('should_reject_a_longer_password_when_its_first_72_bytes_match', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenPasswords(
      'a'.repeat(72),
      'a'.repeat(72) + 'extra',
    );

    // When
    await api.whenTheStoredPasswordIsChecked();

    // Then
    api.thenTheAttemptIsRejectedAndTheOriginalMatches();
  });

  it('should_match_when_a_multibyte_password_has_exactly_72_bytes', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenPasswords(
      'a'.repeat(70) + 'ñ',
      'a'.repeat(70) + 'ñ',
    );

    // When
    await api.whenTheStoredPasswordIsChecked();

    // Then
    api.thenTheAttemptMatches(true);
  });

  it('should_reject_when_a_72_character_password_has_74_bytes', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenPasswords(
      'a'.repeat(70) + 'ñ',
      'a'.repeat(70) + 'ññ',
    );

    // When
    await api.whenTheStoredPasswordIsChecked();

    // Then
    api.thenTheAttemptMatches(false);
  });

  it('should_reject_hashing_when_the_password_has_more_than_72_bytes', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenPasswords(
      'a'.repeat(71) + 'ñ',
    );

    // When
    await api.whenThePasswordIsHashed();

    // Then
    api.thenHashingIsRejected();
  });

  it('should_retry_the_dummy_hash_when_computing_it_failed_once', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenNoStoredHash(
      'fails once',
    );

    // When
    await api.whenCheckingWithoutAStoredHash();

    // Then
    api.thenTheFirstCheckFailsAndTheRetryReturnsFalse();
  });

  it('should_return_false_when_there_is_no_hash_to_compare', async () => {
    // Given
    const api = new BcryptPasswordHasherTestAPI().givenNoStoredHash();

    // When
    await api.whenCheckingWithoutAStoredHash();

    // Then
    api.thenTheAttemptMatches(false);
  });
});
