import { ApiProperty } from '@nestjs/swagger';
import {
  IsByteLength,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
  ValidateBy,
  type ValidationOptions,
} from 'class-validator';

import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  passwordCharacters,
} from '../../../domain/user/password-rules';
import {
  MAX_USERNAME_LENGTH,
  MIN_USERNAME_LENGTH,
  USERNAME_CHAR_PATTERN,
} from '../../../domain/user/username';

/**
 * The minimum of the password, counted as the domain counts it
 * (`passwordCharacters`, Unicode code points). `@MinLength` would count
 * through validator.js, which also drops variation selectors ('❤️' as one),
 * and reject a password the domain and the client accept. Named
 * `minLength`, so the contract's `issue` stays the same.
 */
function MinPasswordCharacters(options: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'minLength',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' &&
          passwordCharacters(value) >= MIN_PASSWORD_LENGTH,
      },
    },
    options,
  );
}

/**
 * Body of `POST /auth/register` (api-contracts §3). Checks the format rules
 * of decision 21 so a bad field gets the contract's `400` with `details`.
 * The username rules come from the `Username` value object, which checks
 * the name again inside the domain.
 */
export class RegisterRequest {
  @ApiProperty({
    example: 'ronald_g',
    minLength: MIN_USERNAME_LENGTH,
    maxLength: MAX_USERNAME_LENGTH,
    pattern: USERNAME_CHAR_PATTERN.source,
  })
  @IsString()
  @Length(MIN_USERNAME_LENGTH, MAX_USERNAME_LENGTH, {
    message: `username must be between ${MIN_USERNAME_LENGTH} and ${MAX_USERNAME_LENGTH} characters`,
  })
  @Matches(USERNAME_CHAR_PATTERN, {
    message: 'username may only contain ASCII letters, digits and underscore',
  })
  readonly username!: string;

  @ApiProperty({
    example: 's3cretPass',
    minLength: MIN_PASSWORD_LENGTH,
    description: `At least ${MIN_PASSWORD_LENGTH} characters and at most ${MAX_PASSWORD_BYTES} bytes in UTF-8`,
  })
  @IsString()
  @MinPasswordCharacters({
    message: `password must have at least ${MIN_PASSWORD_LENGTH} characters`,
  })
  @IsByteLength(0, MAX_PASSWORD_BYTES, {
    message: `password must be at most ${MAX_PASSWORD_BYTES} bytes in UTF-8`,
  })
  readonly password!: string;
}

/**
 * Body of `POST /auth/login`. Only checks that both fields are text: a name
 * or password that breaks the format simply fails as wrong credentials, with
 * the generic `401` (CU-11 A1), instead of a `400` explaining the rules.
 */
export class LoginRequest {
  @ApiProperty({ example: 'ronald_g' })
  @IsString()
  @IsNotEmpty()
  readonly username!: string;

  @ApiProperty({ example: 's3cretPass' })
  @IsString()
  @IsNotEmpty()
  readonly password!: string;
}
