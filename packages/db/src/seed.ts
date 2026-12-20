import { drizzle } from 'drizzle-orm/node-postgres';
import { documents, memberships, users, workspaces } from './schema.js';

const url = process.env.DATABASE_ADMIN_URL;
if (!url) throw new Error('DATABASE_ADMIN_URL is not set');

// Same ids the old tenants seed used, so existing local data and tests keep working.
const ACME = '00000000-0000-4000-8000-000000000001';
const GLOBEX = '00000000-0000-4000-8000-000000000002';

const ACME_OWNER = '00000000-0000-4000-8000-000000000101';
const ACME_ADMIN = '00000000-0000-4000-8000-000000000102';
const ACME_MEMBER = '00000000-0000-4000-8000-000000000103';
const GLOBEX_OWNER = '00000000-0000-4000-8000-000000000201';
const GLOBEX_ADMIN = '00000000-0000-4000-8000-000000000202';
const GLOBEX_MEMBER = '00000000-0000-4000-8000-000000000203';

// Empty until authentication is implemented: nobody can log in with it.
const NO_PASSWORD = '';

const db = drizzle(url);

// Fixed ids and onConflictDoNothing make the seed safe to run repeatedly.
// It connects as the table owner, so the RLS policy on documents does not apply.
await db.transaction(async (tx) => {
  await tx
    .insert(workspaces)
    .values([
      { id: ACME, name: 'Acme' },
      { id: GLOBEX, name: 'Globex' },
    ])
    .onConflictDoNothing();

  await tx
    .insert(users)
    .values([
      {
        id: ACME_OWNER,
        email: 'owner@acme.test',
        name: 'Acme Owner',
        passwordHash: NO_PASSWORD,
      },
      {
        id: ACME_ADMIN,
        email: 'admin@acme.test',
        name: 'Acme Admin',
        passwordHash: NO_PASSWORD,
      },
      {
        id: ACME_MEMBER,
        email: 'member@acme.test',
        name: 'Acme Member',
        passwordHash: NO_PASSWORD,
      },
      {
        id: GLOBEX_OWNER,
        email: 'owner@globex.test',
        name: 'Globex Owner',
        passwordHash: NO_PASSWORD,
      },
      {
        id: GLOBEX_ADMIN,
        email: 'admin@globex.test',
        name: 'Globex Admin',
        passwordHash: NO_PASSWORD,
      },
      {
        id: GLOBEX_MEMBER,
        email: 'member@globex.test',
        name: 'Globex Member',
        passwordHash: NO_PASSWORD,
      },
    ])
    .onConflictDoNothing();

  await tx
    .insert(memberships)
    .values([
      { workspaceId: ACME, userId: ACME_OWNER, role: 'owner' },
      { workspaceId: ACME, userId: ACME_ADMIN, role: 'admin' },
      { workspaceId: ACME, userId: ACME_MEMBER, role: 'member' },
      { workspaceId: GLOBEX, userId: GLOBEX_OWNER, role: 'owner' },
      { workspaceId: GLOBEX, userId: GLOBEX_ADMIN, role: 'admin' },
      { workspaceId: GLOBEX, userId: GLOBEX_MEMBER, role: 'member' },
    ])
    .onConflictDoNothing();

  await tx
    .insert(documents)
    .values([
      {
        id: '00000000-0000-4000-8000-000000001001',
        workspaceId: ACME,
        userId: ACME_OWNER,
        title: 'Acme onboarding guide',
      },
      {
        id: '00000000-0000-4000-8000-000000001002',
        workspaceId: ACME,
        userId: ACME_MEMBER,
        title: 'Acme product FAQ',
      },
      {
        id: '00000000-0000-4000-8000-000000002001',
        workspaceId: GLOBEX,
        userId: GLOBEX_ADMIN,
        title: 'Globex security policy',
      },
      {
        id: '00000000-0000-4000-8000-000000002002',
        workspaceId: GLOBEX,
        userId: GLOBEX_MEMBER,
        title: 'Globex release notes',
      },
    ])
    .onConflictDoNothing();
});

await db.$client.end();
console.log('Seed completed');
