import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { ProcurementService } from './procurement.service';
import { CreatePurchaseRequestDto } from './dto/create-purchase-request.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Procurement')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'procurement', version: '1' })
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @Post('requests')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Create a purchase request' })
  async createRequest(@Body() dto: CreatePurchaseRequestDto, @CurrentUser('id') userId: string) {
    const data = await this.procurementService.createRequest(dto, userId);
    return { success: true, data, message: 'Purchase request created' };
  }

  @Get('requests')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List all purchase requests' })
  async findAllRequests(@Query() query: PaginationDto) {
    return this.procurementService.findAllRequests(query);
  }

  @Put('requests/:id/approve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a purchase request' })
  async approveRequest(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.procurementService.approveRequest(id, userId);
    return { success: true, data, message: 'Purchase request approved' };
  }

  @Put('requests/:id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a purchase request' })
  async rejectRequest(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body('reason') reason: string,
  ) {
    const data = await this.procurementService.rejectRequest(id, userId, reason);
    return { success: true, data, message: 'Purchase request rejected' };
  }

  @Post('requests/:id/create-order')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Convert approved request to purchase order' })
  async createOrder(@Param('id') id: string) {
    const data = await this.procurementService.createPurchaseOrder(id);
    return { success: true, data, message: 'Purchase order created' };
  }

  @Get('orders')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER, UserRole.ACCOUNTANT, UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'List all purchase orders' })
  async findAllOrders(@Query() query: PaginationDto) {
    return this.procurementService.findAllOrders(query);
  }

  @Get('orders/outstanding')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER, UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Get outstanding purchase orders for receiving' })
  async getOutstandingPOs() {
    const data = await this.procurementService.getOutstandingPOs();
    return { success: true, data, message: 'Outstanding POs retrieved' };
  }

  @Get('orders/:id/for-receiving')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER, UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Get purchase order details for receiving' })
  async getPOForReceiving(@Param('id') id: string) {
    const data = await this.procurementService.getPOForReceiving(id);
    return { success: true, data, message: 'PO details retrieved' };
  }
}
