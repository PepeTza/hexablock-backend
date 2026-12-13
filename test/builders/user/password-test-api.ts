import { checkPassword } from '../../../src/domain/user/password-rules';
import type { Result } from '../../../src/domain/shared/result';

/**
 * Testing API: the password rule of decision 21. `given` records the typed
 * password; `when` checks it; `then` reads whether it was accepted or why
 * it was refused.
 */
export class PasswordTestAPI {
  private typed = '';
  private result: Result<string> | null = null;

  // GIVEN
  givenThePassword(password: string): this {
    this.typed = password;
    return this;
  }

  givenAPasswordOfCharacters(count: number, character = 'a'): this {
    return this.givenThePassword(character.repeat(count));
  }

  // WHEN
  whenItIsChecked(): this {
    this.result = checkPassword(this.typed);
    return this;
  }

  // THEN
  thenItIsAccepted(): this {
    expect(this.checked()).toEqual({ ok: true, value: this.typed });
    return this;
  }

  thenItIsRejectedWith(message: string): this {
    expect(this.checked()).toEqual({ ok: false, error: message });
    return this;
  }

  private checked(): Result<string> {
    if (this.result === null) {
      throw new Error('call whenItIsChecked first');
    }
    return this.result;
  }
}
