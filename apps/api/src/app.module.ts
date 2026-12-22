import { fileURLToPath } from 'node:url';
import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { SuccessResponseInterceptor } from './common/interceptors/success-response.interceptor.js';
import { validateEnv } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from '@/modules/auth/index.js';

@Module({
  imports: [
    // The only place that loads and validates env vars; every other module
    // reads them through the global ConfigService.
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // The repo-root .env, resolved from this file rather than the cwd:
      // src/app.module.ts and dist/app.module.js are at the same depth. A
      // missing file is skipped, and variables already in the environment
      // (e.g. set by Compose) win over the file.
      envFilePath: fileURLToPath(new URL('../../../.env', import.meta.url)),
      validate: validateEnv,
    }),
    DatabaseModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // The global pipe and interceptor are registered here rather than with
    // app.useGlobal* in main.ts, so they also apply to e2e tests that build
    // the app from AppModule.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        // Drop properties without decorators and answer 400 when one is sent.
        whitelist: true,
        forbidNonWhitelisted: true,
        // Turn bodies into DTO instances, which also runs @Transform.
        transform: true,
      }),
    },
    { provide: APP_INTERCEPTOR, useClass: SuccessResponseInterceptor },
  ],
})
export class AppModule {}
