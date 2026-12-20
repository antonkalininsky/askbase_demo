import { sql } from 'drizzle-orm';
import {
  index,
  pgEnum,
  pgPolicy,
  pgRole,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Created in docker/postgres/01-app-user.sql, so migrations must not create it.
export const appUser = pgRole('app_user').existing();

const currentWorkspaceId = sql`nullif(current_setting('app.workspace_id', true), '')::uuid`;

export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().notNull(),
    name: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    passwordHash: text('password_hash').notNull(),
  },
  (t) => [uniqueIndex('users_email_lower_idx').on(sql`lower(${t.email})`)],
);

export const workspaces = pgTable('workspaces', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const membershipRole = pgEnum('membership_role', [
  'owner',
  'admin',
  'member',
]);

export const memberships = pgTable(
  'memberships',
  {
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    workspaceId: uuid('workspace_id')
      .references(() => workspaces.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    role: membershipRole().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.workspaceId] }),
    index('memberships_workspace_id_idx').on(t.workspaceId),
  ],
);

export const documents = pgTable(
  'documents',
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    workspaceId: uuid('workspace_id')
      .references(() => workspaces.id, {
        onDelete: 'cascade',
      })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'restrict' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('documents_workspace_id_idx').on(t.workspaceId),
    pgPolicy('documents_workspace_isolation', {
      for: 'all',
      to: appUser,
      using: sql`${t.workspaceId} = ${currentWorkspaceId}`,
      withCheck: sql`${t.workspaceId} = ${currentWorkspaceId}`,
    }),
  ],
);
