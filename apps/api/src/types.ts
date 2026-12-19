import { tenants } from 'db';

export type Tenant = typeof tenants.$inferSelect;
