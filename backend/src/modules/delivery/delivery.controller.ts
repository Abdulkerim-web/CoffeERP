import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { DeliveryService } from './delivery.service';

@ApiTags('Delivery')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'delivery', version: '1' })
export class DeliveryController {
  constructor(private readonly svc: DeliveryService) {}

  @Get()
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
    UserRole.STORE_KEEPER,
    UserRole.DELIVERY_DRIVER,
  )
  @ApiOperation({ summary: 'List deliveries (scoped to assigned driver for DELIVERY_DRIVER)' })
  async findAll(
    @Query() q: PaginationDto,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return this.svc.findAll(q, user);
  }

  @Get('stats')
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
    UserRole.STORE_KEEPER,
    UserRole.DELIVERY_DRIVER,
  )
  async stats(@CurrentUser() user: { id: string; role: UserRole }) {
    return { success: true, data: await this.svc.getStats(user), message: 'Stats' };
  }

  @Get('drivers')
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.STORE_KEEPER,
    UserRole.SALES_REP,
  )
  @ApiOperation({ summary: 'List active delivery drivers for assignment' })
  async drivers() {
    return { success: true, data: await this.svc.listDrivers(), message: 'Drivers retrieved' };
  }

  @Post()
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.STORE_KEEPER,
    UserRole.SALES_REP,
  )
  @ApiOperation({ summary: 'Create delivery record for a PACKED/CONFIRMED order' })
  async create(@Body() body: any, @CurrentUser('id') uid: string) {
    return { success: true, data: await this.svc.create(body, uid), message: 'Delivery created' };
  }

  @Get(':id')
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.SALES_REP,
    UserRole.STORE_KEEPER,
    UserRole.DELIVERY_DRIVER,
  )
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return { success: true, data: await this.svc.findOne(id, user), message: 'Retrieved' };
  }

  @Put(':id/dispatch')
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.STORE_KEEPER,
    UserRole.DELIVERY_DRIVER,
  )
  @ApiOperation({ summary: 'Dispatch delivery (transitions Delivery and Order to OUT_FOR_DELIVERY)' })
  async dispatch(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return { success: true, data: await this.svc.dispatch(id, user), message: 'Dispatched' };
  }

  @Put(':id/complete')
  @Roles(
    UserRole.DELIVERY_DRIVER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.GENERAL_MANAGER,
  )
  @ApiOperation({ summary: 'Complete delivery with Proof of Delivery (POD), consume reserved stock, and establish Customer Receivable invoice' })
  async complete(
    @Param('id') id: string,
    @Body() body: { recipientName?: string; podPhotoUrl?: string; notes?: string },
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return { success: true, data: await this.svc.complete(id, body, user), message: 'Delivery completed with POD' };
  }

  @Put(':id/fail')
  @Roles(
    UserRole.DELIVERY_DRIVER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.GENERAL_MANAGER,
  )
  @ApiOperation({ summary: 'Report failed delivery attempt' })
  async fail(
    @Param('id') id: string,
    @Body() body: { failureReason: string; notes?: string },
    @CurrentUser() user: { id: string; role: UserRole },
  ) {
    return { success: true, data: await this.svc.fail(id, body, user), message: 'Delivery failure recorded' };
  }
}
