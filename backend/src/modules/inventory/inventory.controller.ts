import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'inventory', version: '1' })
export class InventoryController {
  constructor(private readonly svc: InventoryService) {}

  @Get()          async findAll(@Query() q: PaginationDto & { type?: string; originId?: string; roastLevel?: string; warehouseId?: string }) { return this.svc.findAllLots(q); }
  @Get('summary') async getSummary() { return { success: true, data: await this.svc.getSummary(), message: 'Summary retrieved' }; }
  @Get('warehouses') async getWarehouses() { return { success: true, data: await this.svc.getWarehouses(), message: 'Warehouses retrieved' }; }
  @Get('origins') async getOrigins() { return { success: true, data: await this.svc.getOrigins(), message: 'Origins retrieved' }; }
  
  // Reserve Stock Management Endpoints
  @Get('reserve-stock/status')
  async getReserveStockStatus() {
    return { success: true, data: await this.svc.getReserveStockStatus(), message: 'Reserve stock status retrieved' };
  }

  @Get('reserve-stock/recommendations')
  async getReplenishmentRecommendations() {
    return { success: true, data: await this.svc.getReplenishmentRecommendations(), message: 'Replenishment recommendations generated' };
  }

  @Get('reserve-stock/targets')
  async getReserveTargets() {
    return { success: true, data: await this.svc.getReserveTargets(), message: 'Reserve targets retrieved' };
  }

  @Post('reserve-stock/targets')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  async createReserveTarget(@Body() body: { originId: string; roastLevel: string; targetKg: number; description?: string }) {
    return { success: true, data: await this.svc.createReserveTarget(body.originId, body.roastLevel, body.targetKg, body.description), message: 'Reserve target created' };
  }

  @Put('reserve-stock/targets/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  async updateReserveTarget(@Param('id') id: string, @Body() body: { targetKg: number; description?: string }) {
    return { success: true, data: await this.svc.updateReserveTarget(id, body.targetKg, body.description), message: 'Reserve target updated' };
  }

  @Post('reserve-stock/allocate')
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER, UserRole.HEAD_ROASTER)
  async allocateInventory(@Body() body: { originId: string; roastLevel: string; quantityKg: number }) {
    return { success: true, data: await this.svc.allocateInventoryFIFO(body.originId, body.roastLevel, body.quantityKg), message: 'Inventory allocated (FIFO)' };
  }

  @Post()
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Create initial / opening inventory lot (Storekeeper only)' })
  async create(@Body() body: any) { return { success: true, data: await this.svc.createLot(body), message: 'Inventory lot created' }; }

  @Get(':id')     async findOne(@Param('id') id: string) { return { success: true, data: await this.svc.findOneLot(id), message: 'Lot retrieved' }; }

  @Put(':id/adjust')
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Adjust stock quantity (Storekeeper only)' })
  async adjust(@Param('id') id: string, @Body() body: { adjustment: number; reason: string }) {
    return { success: true, data: await this.svc.adjustStock(id, body.adjustment, body.reason), message: 'Stock adjusted' };
  }
}
