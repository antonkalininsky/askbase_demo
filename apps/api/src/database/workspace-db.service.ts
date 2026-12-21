import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb, withWorkspace, type Database, type Transaction } from 'db';
import type { EnvironmentVariables } from '@/config/env.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class WorkspaceDb implements OnModuleDestroy {
  private readonly db: Database;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.db = createDb(config.get('DATABASE_URL', { infer: true }));
  }

  /**
   * Runs `fn` in a transaction whose RLS-protected tables (documents) show
   * only rows of the given workspace. It does not check that the current user
   * belongs to that workspace: callers must do that before calling it.
   *
   * Throws on a missing or malformed id instead of running with no workspace,
   * where documents would silently come back empty. Use runUnscoped for
   * queries that intentionally have no workspace.
   */
  async run<T>(
    workspaceId: string,
    fn: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    if (typeof workspaceId !== 'string' || !UUID.test(workspaceId)) {
      throw new Error(
        `WorkspaceDb.run needs a workspace uuid, got ${JSON.stringify(workspaceId)}`,
      );
    }
    return withWorkspace(this.db, workspaceId, fn);
  }

  /**
   * Runs `fn` with no workspace set and no transaction of its own, for tables
   * without RLS (users, workspaces, memberships), e.g. login or the membership
   * check that happens before a workspace is chosen. Documents are not
   * readable or writable here: RLS hides every row.
   */
  runUnscoped<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    return fn(this.db);
  }

  async onModuleDestroy() {
    await this.db.$client.end();
  }
}
