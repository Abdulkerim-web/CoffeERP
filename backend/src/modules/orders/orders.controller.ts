import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OrderStatus, UserRole } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new sales order' })
  async create(@Body() dto: CreateOrderDto, @CurrentUser('id') userId: string) {
    const data = await this.ordersService.create(dto, userId);
    return { success: true, data, message: 'Order created' };
  }

  @Get()
  @ApiOperation({ summary: 'List all orders (filtered by role)' })
  async findAll(@Query() query: PaginationDto, @CurrentUser() user: { id: string; role: UserRole }) {
    return this.ordersService.findAll(query, user.id, user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full order detail' })
  async findOne(@Param('id') id: string) {
    const data = await this.ordersService.findOne(id);
    return { success: true, data, message: 'Order retrieved' };
  }

  @Get(':id/feasibility')
  @ApiOperation({ summary: 'Check if stock is available for this order' })
  async checkFeasibility(@Param('id') id: string) {
    const data = await this.ordersService.checkFeasibility(id);
    return { success: true, data, message: 'Feasibility check complete' };
  }

  @Put(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm order' })
  async confirm(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.ordersService.updateStatus(id, OrderStatus.CONFIRMED, userId);
    return { success: true, data, message: 'Order confirmed' };
  }

  @Put(':id/mark-producing')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark order as In Production' })
  async markProducing(@Param('id') id: string) {
    const data = await this.ordersService.updateStatus(id, OrderStatus.IN_PRODUCTION);
    return { success: true, data, message: 'Order marked as In Production' };
  }

  @Put(':id/mark-packed')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark order as Packed' })
  async markPacked(@Param('id') id: string) {
    const data = await this.ordersService.updateStatus(id, OrderStatus.PACKED);
    return { success: true, data, message: 'Order marked as Packed' };
  }

  @Put(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an order' })
  async cancel(@Param('id') id: string, @Body('reason') reason: string) {
    const data = await this.ordersService.updateStatus(id, OrderStatus.CANCELLED, undefined, reason);
    return { success: true, data, message: 'Order cancelled' };
  }

  @Get(':id/reservations')
  @ApiOperation({ summary: 'Get inventory reservations for an order' })
  async getReservations(@Param('id') id: string) {
    const data = await this.ordersService.getOrderReservations(id);
    return { success: true, data, message: 'Reservations retrieved' };
  }
}
