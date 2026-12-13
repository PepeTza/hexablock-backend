import { checkPassword } from '../../domain/user/password-rules';
import { Username } from '../../domain/user/username';
import { ApplicationError } from '../errors/application-error';

/** Username and password as typed by the player (register and login). */
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/** Credentials that keep the rules of decision 21, ready to store. */
export interface CheckedCredentials {
  readonly username: Username;
  readonly password: string;
}

/**
 * Checks new credentials with the domain rules, for every caller that
 * creates an account (register and the admin seed), whether or not an HTTP
 * DTO checked them first. A broken rule is `invalid` (400), never a domain
 * exception that would surface as 500.
 */
export function checkNewCredentials(
  credentials: Credentials,
): CheckedCredentials {
  const username = Username.parse(credentials.username);
  if (!username.ok) {
    throw new ApplicationError('invalid', username.error);
  }
  const password = checkPassword(credentials.password);
  if (!password.ok) {
    throw new ApplicationError('invalid', password.error);
  }
  return { username: username.value, password: password.value };
}
