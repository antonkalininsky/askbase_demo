import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import type { ApiResult } from './common/types.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): ApiResult<string> {
    return { data: this.appService.getHello() };
  }
}
