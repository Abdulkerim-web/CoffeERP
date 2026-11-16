import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { MachinesService } from './machines.service';

@ApiTags('Machines')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'machines', version: '1' })
export class MachinesController {
  constructor(private readonly svc: MachinesService) {}
  @Get()              async findAll(@Query() q: PaginationDto) { return this.svc.findAll(q); }
  @Get('status-summary') async summary() { return { success: true, data: await this.svc.getStatusSummary(), message: 'Summary' }; }
  @Post()             async create(@Body() body: any) { return { success: true, data: await this.svc.create(body), message: 'Machine created' }; }
  @Get(':id')         async findOne(@Param('id') id: string) { return { success: true, data: await this.svc.findOne(id), message: 'Machine retrieved' }; }
  @Put(':id/status')  async updateStatus(@Param('id') id: string, @Body('status') status: string) { return { success: true, data: await this.svc.updateStatus(id, status), message: 'Updated' }; }
  @Post(':id/maintenance') async addMaint(@Param('id') id: string, @Body() body: any) { return { success: true, data: await this.svc.addMaintenanceLog(id, body), message: 'Log added' }; }
}