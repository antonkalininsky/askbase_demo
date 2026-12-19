import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { createDb, withTenant, type Transaction } from 'db';

@Injectable()
export class TenantDb implements OnModuleDestroy {
  private readonly db = createDb(databaseUrl());

  /** Runs `fn` in a transaction that can only access rows of the given tenant. */
  run<T>(tenantId: string, fn: (tx: Transaction) => Promise<T>): Promise<T> {
    return withTenant(this.db, tenantId, fn);
  }

  async onModuleDestroy() {
    await this.db.$client.end();
  }
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return url;
}
