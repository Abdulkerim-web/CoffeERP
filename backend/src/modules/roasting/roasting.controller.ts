import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { RoastingService } from './roasting.service';

@ApiTags('Roasting')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'roasting', version: '1' })
export class RoastingController {
  constructor(private readonly svc: RoastingService) {}
  @Get()           async findAll(@Query() q: PaginationDto) { return this.svc.findAll(q); }
  @Get('stats')    async stats() { return { success: true, data: await this.svc.getStats(), message: 'Stats retrieved' }; }
  @Post()          async create(@Body() body: any, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.create(body, uid), message: 'Job created' }; }
  @Get(':id')      async findOne(@Param('id') id: string) { return { success: true, data: await this.svc.findOne(id), message: 'Retrieved' }; }
  @Post(':id/assign-lots') async assignLots(@Param('id') id: string, @Body('lots') lots: { lotId: string; quantityKg: number }[]) { 
    return await this.svc.assignLotsToJob(id, lots); 
  }
  @Post(':id/cancel') async cancelJob(@Param('id') id: string) {
    return await this.svc.cancelRoastingJob(id);
  }
  @Post(':id/batch/start')    async startBatch(@Param('id') id: string, @Body() body: any) { return { success: true, data: await this.svc.startBatch(id, body), message: 'Batch started' }; }
  @Put('/batch/:batchId/complete') async completeBatch(@Param('batchId') id: string, @Body() body: any) { return { success: true, data: await this.svc.completeBatch(id, body), message: 'Completed' }; }
}
