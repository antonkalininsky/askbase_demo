import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { UsersService } from '../../users/services/users.service.js';
import type { CreateUserInput, User } from '../../users/types/types.js';
import type { JwtPayload, LoginInput, LoginResult } from '../types/types.js';

// A valid bcrypt hash that matches no real password. Login compares against it
// when the email is unknown, so the response takes as long as for a wrong
// password and does not reveal which emails are registered.
const DUMMY_PASSWORD_HASH =
  '$2b$10$q26YZLU95.8Qrcs7bAaYUepAAU32E231tHVO.CNZO3i/XIrwj9yWe';

// bcrypt ignores everything after the first 72 bytes. RegisterDto refuses
// longer passwords, so a longer one at login can only be a wrong one that
// shares the first 72 bytes with the real password.
const BCRYPT_MAX_PASSWORD_BYTES = 72;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Creates a user with a hashed password. Throws ConflictException when the
   * email is already taken.
   */
  public async register(input: CreateUserInput): Promise<User> {
    return this.usersService.createUser(input);
  }

  /**
   * Returns a signed access token for the user whose email and password
   * match. Throws UnauthorizedException with the same message whether the
   * email is unknown or the password is wrong.
   */
  public async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.usersService.getUserWithPasswordHashByEmail(
      input.email,
    );

    // Compares even when the length check already fails, so every rejection
    // takes as long as a wrong password.
    const passwordMatches = await bcrypt.compare(
      input.password,
      user?.passwordHash || DUMMY_PASSWORD_HASH,
    );
    const passwordFits =
      Buffer.byteLength(input.password, 'utf8') <= BCRYPT_MAX_PASSWORD_BYTES;
    if (!user || !passwordMatches || !passwordFits) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = { sub: user.id, email: user.email };
    return { accessToken: await this.jwtService.signAsync(payload) };
  }
}
