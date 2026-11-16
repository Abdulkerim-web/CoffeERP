import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { ReceivingService } from './receiving.service';
import { CreateReceivingDto } from './dto/create-receiving.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Receiving')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'receiving', version: '1' })
export class ReceivingController {
  constructor(private readonly receivingService: ReceivingService) {}

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Record a new goods received note (GRN)' })
  async create(@Body() dto: CreateReceivingDto) {
    const data = await this.receivingService.create(dto);
    return { success: true, data, message: 'GRN created successfully' };
  }

  @Get()
  @ApiOperation({ summary: 'List all receiving records' })
  async findAll(@Query() query: PaginationDto) {
    return this.receivingService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get GRN detail' })
  async findOne(@Param('id') id: string) {
    const data = await this.receivingService.findOne(id);
    return { success: true, data, message: 'GRN retrieved' };
  }

  @Get(':id/qc-status')
  @ApiOperation({ summary: 'Check QC status for GRN' })
  async checkQcStatus(@Param('id') id: string) {
    const data = await this.receivingService.checkQcStatus(id);
    return { success: true, data, message: 'QC status retrieved' };
  }

  @Put(':id/confirm')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.INVENTORY_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm GRN and create inventory lot' })
  async confirm(
    @Param('id') id: string,
    @Body('originId') originId: string,
    @Body('warehouseId') warehouseId: string,
  ) {
    const data = await this.receivingService.confirm(id, originId, warehouseId);
    return { success: true, data, message: 'GRN confirmed and inventory lot created' };
  }

  @Put(':id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.INVENTORY_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject incoming delivery' })
  async reject(@Param('id') id: string, @Body('reason') reason: string) {
    const data = await this.receivingService.reject(id, reason);
    return { success: true, data, message: 'GRN rejected' };
  }
}
