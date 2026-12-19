import { tenants } from 'db';
import { TenantDb } from '../src/database/tenant-db.service.js';

// Created by `pnpm db:seed`.
const ACME = '00000000-0000-4000-8000-000000000001';

describe('Row-level security (e2e)', () => {
  const db = new TenantDb();

  afterAll(() => db.onModuleDestroy());

  it('shows only the current tenant', async () => {
    const rows = await db.run(ACME, (tx) => tx.select().from(tenants));
    expect(rows.map((t) => t.id)).toEqual([ACME]);
  });

  it('shows nothing without a tenant', async () => {
    const rows = await db.run('', (tx) => tx.select().from(tenants));
    expect(rows).toEqual([]);
  });

  it('does not let the API create tenants', async () => {
    const insert = db.run(ACME, (tx) =>
      tx.insert(tenants).values({ name: 'Intruder' }),
    );
    // 42501: insufficient_privilege
    await expect(insert).rejects.toMatchObject({ cause: { code: '42501' } });
  });
});
