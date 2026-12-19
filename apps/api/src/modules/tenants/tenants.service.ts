import { Injectable } from '@nestjs/common';
import { TenantDb } from '../../database/tenant-db.service.js';
import { eq, tenants } from 'db';
import { Tenant } from '../../types.js';

@Injectable()
export class TenantsService {
  constructor(private readonly db: TenantDb) {}

  public async getTenantById(id: string): Promise<Tenant[]> {
    return await this.db.run(id, (tx) =>
      tx.select().from(tenants).where(eq(tenants.id, id)),
    );
  }
}
