import { Username } from '../../../src/domain/user/username';

describe('Username.parse', () => {
  it('should_return_a_failure_when_the_username_breaks_the_format', () => {
    // Act: too short to be a username (decision 21).
    const result = Username.parse('ab');

    // Assert: a value, not an exception.
    expect(result).toEqual({
      ok: false,
      error:
        'username must be 3-20 characters: ASCII letters, digits and underscore',
    });
  });

  it('should_return_the_lower_cased_username_when_the_format_holds', () => {
    // Act
    const result = Username.parse('Ronald_G');

    // Assert
    expect(result.ok && result.value.value).toBe('ronald_g');
  });
});
