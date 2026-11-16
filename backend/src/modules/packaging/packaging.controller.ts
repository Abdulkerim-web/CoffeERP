import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PackagingService } from './packaging.service';

@ApiTags('Packaging')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'packaging', version: '1' })
export class PackagingController {
  constructor(private readonly svc: PackagingService) {}
  @Get()              async findAll(@Query() q: PaginationDto) { return this.svc.findAll(q); }
  @Get('stats')       async stats() { return { success: true, data: await this.svc.getStats(), message: 'Stats' }; }
  @Get('package-sizes') async sizes() { return { success: true, data: await this.svc.getPackageSizes(), message: 'Sizes retrieved' }; }
  @Post()             async create(@Body() body: any, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.create(body, uid), message: 'Job created' }; }
  @Put(':id/complete') async complete(@Param('id') id: string, @Body() body: { warehouseId: string; notes?: string }) {
    return await this.svc.complete(id, body);
  }
  @Put(':id/status')  async updateStatus(@Param('id') id: string, @Body('status') status: string) { return { success: true, data: await this.svc.updateStatus(id, status), message: 'Updated' }; }
}