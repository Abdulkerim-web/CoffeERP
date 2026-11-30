import { Controller, Get, Post, Put, Body, Param, Query, Req, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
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
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Record a physical delivery into temporary holding (Storekeeper only)' })
  async create(@Body() dto: CreateReceivingDto, @Req() req: any) {
    const data = await this.receivingService.create(dto, req.user?.id, req.user?.role);
    return { success: true, data, message: 'Delivery recorded in temporary holding' };
  }

  @Get()
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List receiving records' })
  async findAll(@Query() query: PaginationDto) {
    return this.receivingService.findAll(query);
  }

  @Get(':id')
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get GRN detail' })
  async findOne(@Param('id') id: string) {
    const data = await this.receivingService.findOne(id);
    return { success: true, data, message: 'GRN retrieved' };
  }

  @Get(':id/qc-status')
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Check QC status for GRN' })
  async checkQcStatus(@Param('id') id: string) {
    const data = await this.receivingService.checkQcStatus(id);
    return { success: true, data, message: 'QC status retrieved' };
  }

  @Put(':id/confirm')
  @Roles(UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Storekeeper confirms final acceptance and posts accepted quantity to inventory' })
  async confirm(
    @Param('id') id: string,
    @Body() body: { warehouseId: string; acceptedWeightKg?: number },
    @Req() req: any,
  ) {
    const data = await this.receivingService.confirm(
      id,
      body.warehouseId,
      req.user?.id,
      req.user?.role,
      body.acceptedWeightKg,
    );
    return { success: true, data, message: 'Accepted coffee posted to green inventory' };
  }

  @Put(':id/reject')
  @Roles(UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Storekeeper records rejected coffee as quarantined/returned after QC rejection' })
  async reject(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    const data = await this.receivingService.reject(id, reason, req.user?.id, req.user?.role);
    return { success: true, data, message: 'Rejected coffee recorded separately from usable inventory' };
  }
}
