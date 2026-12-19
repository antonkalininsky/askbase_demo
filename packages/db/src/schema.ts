import { sql } from 'drizzle-orm';
import {
  pgPolicy,
  pgRole,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// Created in docker/postgres/01-app-user.sql, so migrations must not create it.
export const appUser = pgRole('app_user').existing();

// NULL when no tenant is set, so queries outside a tenant context see no rows.
const currentTenantId = sql`nullif(current_setting('app.tenant_id', true), '')::uuid`;

export const tenants = pgTable(
  'tenants',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Read-only for the API: there is no policy for INSERT, UPDATE or DELETE.
    pgPolicy('tenants_select_own', {
      for: 'select',
      to: appUser,
      using: sql`${t.id} = ${currentTenantId}`,
    }),
  ],
);
