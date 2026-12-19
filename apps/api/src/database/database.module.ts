import { Global, Module } from '@nestjs/common';
import { TenantDb } from './tenant-db.service.js';

@Global()
@Module({
  providers: [TenantDb],
  exports: [TenantDb],
})
export class DatabaseModule {}
