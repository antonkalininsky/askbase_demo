import { Transform } from 'class-transformer';
import {
  IsByteLength,
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

// Runs before validation (the global pipe has transform: true), so " a@b.c "
// passes IsEmail and "   " fails IsNotEmpty. Non-strings are left for
// IsString to reject.
const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export class RegisterDto {
  @Trim()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  // bcrypt ignores everything after the first 72 bytes, so a longer password
  // would be accepted with any ending: reject it instead.
  @IsString()
  @MinLength(8)
  @IsByteLength(0, 72, { message: 'password must be at most 72 bytes' })
  password: string;
}

// No format or length rules beyond "present": login answers 401 for any wrong
// credentials, and old passwords must keep working if the rules change.
export class LoginDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
