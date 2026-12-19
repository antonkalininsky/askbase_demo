import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
  // Only "migrate" connects to the database; "generate" works without it.
  dbCredentials: { url: process.env.DATABASE_ADMIN_URL ?? '' },
});
