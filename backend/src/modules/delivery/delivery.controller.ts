import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { DeliveryService } from './delivery.service';

@ApiTags('Delivery')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'delivery', version: '1' })
export class DeliveryController {
  constructor(private readonly svc: DeliveryService) {}
  @Get() async findAll(@Query() q: PaginationDto) { return this.svc.findAll(q); }
  @Get('stats') async stats() { return { success: true, data: await this.svc.getStats(), message: 'Stats' }; }
  @Post() async create(@Body() body: any, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.create(body, uid), message: 'Created' }; }
  @Get(':id') async findOne(@Param('id') id: string) { return { success: true, data: await this.svc.findOne(id), message: 'Retrieved' }; }
  @Put(':id/dispatch') async dispatch(@Param('id') id: string) { return { success: true, data: await this.svc.dispatch(id), message: 'Dispatched' }; }
  @Put(':id/complete') async complete(@Param('id') id: string) { return { success: true, data: await this.svc.complete(id), message: 'Completed' }; }

}