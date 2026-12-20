import { Global, Module } from '@nestjs/common';
import { WorkspaceDb } from './workspace-db.service.js';

@Global()
@Module({
  providers: [WorkspaceDb],
  exports: [WorkspaceDb],
})
export class DatabaseModule {}
