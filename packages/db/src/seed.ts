import { drizzle } from 'drizzle-orm/node-postgres';
import { tenants } from './schema.js';

const url = process.env.DATABASE_ADMIN_URL;
if (!url) throw new Error('DATABASE_ADMIN_URL is not set');

const ACME = '00000000-0000-4000-8000-000000000001';
const GLOBEX = '00000000-0000-4000-8000-000000000002';

const db = drizzle(url);

// Fixed ids and onConflictDoNothing make the seed safe to run repeatedly.
await db.transaction(async (tx) => {
  await tx
    .insert(tenants)
    .values([
      { id: ACME, name: 'Acme' },
      { id: GLOBEX, name: 'Globex' },
    ])
    .onConflictDoNothing();
});

await db.$client.end();
console.log('Seed completed');
