import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { ApiResult } from '@/common/types.js';
import type { User } from '@/modules/users/index.js';
// A value import, not `import type`: ValidationPipe reads the DTO classes from
// the parameter metadata at runtime.
import { LoginDto, RegisterDto } from '../dtos/auth.dto.js';
import { AuthService } from '../services/auth.service.js';
import type { LoginResult } from '../types/types.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // 201 with the created user, 409 if the email is taken.
  @Post('register')
  public async register(@Body() dto: RegisterDto): Promise<ApiResult<User>> {
    return { data: await this.authService.register(dto) };
  }

  // 200 with { accessToken }, 401 on a wrong email or password.
  @Post('login')
  @HttpCode(HttpStatus.OK)
  public async login(@Body() dto: LoginDto): Promise<ApiResult<LoginResult>> {
    return { data: await this.authService.login(dto) };
  }
}
