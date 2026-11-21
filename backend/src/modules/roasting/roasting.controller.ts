import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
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

  @Get('stats')
  @ApiOperation({ summary: 'Get overall roasting production and yield statistics' })
  async stats() {
    return { success: true, data: await this.svc.getStats(), message: 'Stats retrieved' };
  }

  @Get('eligible-lots')
  @ApiOperation({ summary: 'Get eligible green coffee lots that have completed final Storekeeper acceptance' })
  async getEligibleLots(@Query('originId') originId?: string) {
    const data = await this.svc.getEligibleGreenLots(originId);
    return { success: true, data, message: 'Eligible green coffee lots retrieved' };
  }

  @Get('batches')
  @ApiOperation({ summary: 'List roasting batches with yield and loss metrics' })
  async getBatches(@Query() q: PaginationDto & { jobId?: string; status?: string }) {
    return this.svc.getBatches(q);
  }

  @Get('batches/:batchId')
  @ApiOperation({ summary: 'Get roasting batch detail' })
  async getBatch(@Param('batchId') batchId: string) {
    const data = await this.svc.findOneBatch(batchId);
    return { success: true, data, message: 'Batch retrieved' };
  }

  @Get()
  @ApiOperation({ summary: 'List roasting jobs' })
  async findAll(@Query() q: PaginationDto & { status?: string; originId?: string }) {
    return this.svc.findAll(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get roasting job detail' })
  async findOne(@Param('id') id: string) {
    return { success: true, data: await this.svc.findOne(id), message: 'Job retrieved' };
  }

  @Post()
  @ApiOperation({ summary: 'Create a roasting job with optional immediate green coffee allocation' })
  async create(@Body() body: any, @CurrentUser('id') uid: string) {
    const data = await this.svc.create(body, uid);
    return { success: true, data, message: 'Roasting job created successfully' };
  }

  @Post(':id/assign-lots')
  @ApiOperation({ summary: 'Assign and reserve green coffee lots for a roasting job' })
  async assignLots(
    @Param('id') id: string,
    @Body('lots') lots: { lotId: string; quantityKg: number }[],
  ) {
    return this.svc.assignLotsToJob(id, lots);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a roasting job and release reserved green coffee inventory' })
  async cancelJob(@Param('id') id: string) {
    return this.svc.cancelRoastingJob(id);
  }

  @Post(':id/batch/start')
  @ApiOperation({ summary: 'Start a roasting batch for a job' })
  async startBatch(@Param('id') id: string, @Body() body: any) {
    const data = await this.svc.startBatch(id, body);
    return { success: true, data, message: 'Roasting batch started' };
  }

  @Put('batch/:batchId/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a roasting batch, record actual output, deduct green stock, and register roasted lot' })
  async completeBatch(@Param('batchId') batchId: string, @Body() body: any) {
    const data = await this.svc.completeBatch(batchId, body);
    return { success: true, data, message: 'Roasting batch completed' };
  }
}
