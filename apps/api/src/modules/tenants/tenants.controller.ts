import { Controller, Get, Param } from '@nestjs/common';
import { TenantsService } from './tenants.service.js';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get(':id')
  public async getTenantById(@Param('id') id: string): Promise<any> {
    return await this.tenantsService.getTenantById(id);
  }
}
