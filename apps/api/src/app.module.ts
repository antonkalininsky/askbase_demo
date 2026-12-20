import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AppController],
  providers: [
    AppService,
    // Registered here rather than with app.useGlobalPipes in main.ts, so it
    // also applies to e2e tests that build the app from AppModule.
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
  ],
})
export class AppModule {}
