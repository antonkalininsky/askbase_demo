import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';
import { TenantsModule } from './modules/tenants/tenants.module.js';

@Module({
  imports: [DatabaseModule, TenantsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
