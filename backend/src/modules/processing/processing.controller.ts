/**
 * @deprecated PHASE 2C DEPRECATION NOTICE
 * 
 * This controller is DEPRECATED. All routes have been removed from app.module.ts.
 * See processing.service.ts for full deprecation details.
 * 
 * DO NOT REGISTER THIS MODULE IN app.module.ts
 */
import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ProcessingService } from './processing.service';

@ApiTags('Processing')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'processing', version: '1' })
export class ProcessingController {
  constructor(private readonly svc: ProcessingService) {}
  @Get()          async findAll(@Query() q: PaginationDto) { return this.svc.findAll(q); }
  @Get('stats')   async stats() { return { success: true, data: await this.svc.getStats(), message: 'Stats retrieved' }; }
  @Post()         async create(@Body() body: any) { return { success: true, data: await this.svc.create(body), message: 'Batch created' }; }
  @Put(':id/complete') async complete(@Param('id') id: string, @Body() body: any) {
    return { success: true, data: await this.svc.complete(id, body), message: 'Batch completed' };
  }

  @Put(':id/status') async updateStatus(@Param('id') id: string, @Body() body: any) {
    return { success: true, data: await this.svc.updateStatus(id, body.status, body.outputWeightKg), message: 'Updated' };
  }
}