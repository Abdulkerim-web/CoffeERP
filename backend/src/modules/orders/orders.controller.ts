import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OrderStatus, UserRole, RoastLevel } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ApproveOrderDto } from './dto/approve-order.dto';
import { RejectOrderDto } from './dto/reject-order.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get sales KPI summary, revenue, and order status counts' })
  async getStats() {
    const data = await this.ordersService.getStats();
    return { success: true, data, message: 'Sales statistics retrieved' };
  }

  @Get('finished-goods-availability')
  @ApiOperation({ summary: 'Inspect available finished goods stock matching ordered product criteria' })
  async getFinishedGoodsAvailability(
    @Query('productForm') productForm?: string,
    @Query('originId') originId?: string,
    @Query('roastLevel') roastLevel?: RoastLevel,
    @Query('packageSizeId') packageSizeId?: string,
    @Query('packagingMaterialId') packagingMaterialId?: string,
    @Query('quantity') quantity?: string,
  ) {
    const data = await this.ordersService.getFinishedGoodsAvailability({
      productForm,
      originId,
      roastLevel,
      packageSizeId,
      packagingMaterialId,
      quantity: quantity ? Number(quantity) : undefined,
    });
    return { success: true, data, message: 'Finished goods availability retrieved' };
  }

  @Post()
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
    UserRole.CUSTOMER,
  )
  @ApiOperation({ summary: 'Create a new sales order (DRAFT or PENDING_APPROVAL)' })
  async create(@Body() dto: CreateOrderDto, @CurrentUser('id') userId: string) {
    const data = await this.ordersService.create(dto, userId);
    return { success: true, data, message: 'Sales order created successfully' };
  }

  @Get()
  @ApiOperation({ summary: 'List all sales orders with role-based filtering' })
  async findAll(
    @Query() query: PaginationDto & { status?: OrderStatus; customerId?: string },
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.ordersService.findAll(query, user.id, user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full sales order detail with line items, approvals, and reservations' })
  async findOne(@Param('id') id: string) {
    const data = await this.ordersService.findOne(id);
    return { success: true, data, message: 'Sales order retrieved' };
  }

  @Get(':id/feasibility')
  @ApiOperation({ summary: 'Check stock feasibility and shortage for each order product line' })
  async checkFeasibility(@Param('id') id: string) {
    const data = await this.ordersService.checkFeasibility(id);
    return { success: true, data, message: 'Stock feasibility analysis complete' };
  }

  @Put(':id/submit')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
  )
  @ApiOperation({ summary: 'Sales Staff: Submit draft order for Manager review & approval' })
  async submitForApproval(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.ordersService.submitForApproval(id, userId);
    return { success: true, data, message: 'Order submitted for manager approval' };
  }

  @Put(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Manager: Review & approve sales order, atomically reserving finished goods' })
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveOrderDto,
    @CurrentUser('id') managerId: string,
  ) {
    const data = await this.ordersService.approve(id, managerId, dto);
    return { success: true, data, message: 'Order approved and finished goods reserved' };
  }

  @Put(':id/adjust-price')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Manager: Explicitly adjust a line item unit price before approval/fulfillment' })
  async adjustPrice(
    @Param('id') id: string,
    @Body() body: { lineItemId: string; unitPrice: number; reason?: string },
    @CurrentUser('id') managerId: string,
  ) {
    const data = await this.ordersService.adjustLinePrice(
      id,
      body.lineItemId,
      Number(body.unitPrice),
      managerId,
      body.reason,
    );
    return { success: true, data, message: 'Order line price explicitly adjusted' };
  }

  @Put(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Manager: Reject sales order with mandatory rejection reason' })
  async reject(
    @Param('id') id: string,
    @Body() dto: RejectOrderDto,
    @CurrentUser('id') managerId: string,
  ) {
    const data = await this.ordersService.reject(id, managerId, dto);
    return { success: true, data, message: 'Order rejected with recorded reason' };
  }

  @Put(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
    UserRole.CUSTOMER,
  )
  @ApiOperation({ summary: 'Cancel order and safely release all active inventory reservations' })
  async cancel(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.ordersService.cancel(id, userId, reason);
    return { success: true, data, message: 'Order cancelled and reserved stock released' };
  }

  @Get(':id/reservations')
  @ApiOperation({ summary: 'Get active inventory reservations for an order' })
  async getReservations(@Param('id') id: string) {
    const data = await this.ordersService.getOrderReservations(id);
    return { success: true, data, message: 'Inventory reservations retrieved' };
  }
}
