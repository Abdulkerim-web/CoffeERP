import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { PurchasingRequestsService } from './purchasing-requests.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Purchasing Requests')
@ApiBearerAuth()
@Controller('api/v1/purchasing-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PurchasingRequestsController {
  constructor(private readonly service: PurchasingRequestsService) {}

  // ===== MANAGER ENDPOINTS =====

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Create purchasing request to supplier' })
  async createRequest(@Request() req: any, @Body() data: any) {
    const result = await this.service.createRequest(req.user.userId, data);
    return { success: true, data: result, message: 'Purchasing request created' };
  }

  @Get('manager/all')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Get all purchasing requests (manager view)' })
  async getRequestsForManager(@Query() filters: any) {
    const data = await this.service.getRequestsForManager(filters);
    return { success: true, data, message: 'Requests retrieved' };
  }

  @Get('manager/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Get request details (manager view)' })
  async getRequestDetails(@Param('id') id: string) {
    const data = await this.service.getRequestDetails(id);
    return { success: true, data, message: 'Request retrieved' };
  }

  @Put('manager/:id/accept-counterproposal')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Accept supplier counterproposal' })
  async acceptCounterproposal(@Param('id') id: string, @Request() req: any, @Body() body: any) {
    const data = await this.service.acceptCounterproposal(id, req.user.userId, body.notes);
    return { success: true, data, message: 'Counterproposal accepted' };
  }

  @Put('manager/:id/reject-counterproposal')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Reject supplier counterproposal' })
  async rejectCounterproposal(@Param('id') id: string, @Request() req: any, @Body() body: any) {
    const data = await this.service.rejectCounterproposal(id, req.user.userId, body.reason);
    return { success: true, data, message: 'Counterproposal rejected' };
  }

  @Get('manager/statistics')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Get request statistics' })
  async getStatistics(@Query('supplierId') supplierId?: string) {
    const data = await this.service.getRequestStatistics(supplierId);
    return { success: true, data, message: 'Statistics retrieved' };
  }

  @Put('manager/:id/approve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Final manager approval (only after supplier acceptance)' })
  async approveRequest(@Param('id') id: string, @Request() req: any) {
    const data = await this.service.managerApproveRequest(id, req.user.userId);
    return { success: true, data, message: 'Request approved successfully' };
  }

  @Put('manager/:id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Manager reject request' })
  async managerRejectRequest(@Param('id') id: string, @Request() req: any, @Body() body: any) {
    const data = await this.service.managerRejectRequest(id, req.user.userId, body.reason);
    return { success: true, data, message: 'Request rejected' };
  }

  @Post('manager/:id/create-purchase-order')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Create official Purchase Order from approved request' })
  async createPurchaseOrder(@Param('id') id: string) {
    const data = await this.service.createPurchaseOrder(id);
    return { success: true, data, message: 'Purchase Order created successfully' };
  }

  // ===== SUPPLIER ENDPOINTS =====

  @Get('supplier/my-requests')
  @Roles(UserRole.SUPPLIER)
  @ApiOperation({ summary: 'Get purchasing requests for logged-in supplier' })
  async getRequestsForSupplier(@Request() req: any) {
    const data = await this.service.getRequestsForSupplier(req.user.userId);
    return { success: true, data, message: 'Requests retrieved' };
  }

  @Get('supplier/:id')
  @Roles(UserRole.SUPPLIER)
  @ApiOperation({ summary: 'Get request details (supplier view)' })
  async getRequestForSupplier(@Request() req: any, @Param('id') id: string) {
    const data = await this.service.getRequestForSupplier(req.user.userId, id);
    return { success: true, data, message: 'Request retrieved' };
  }

  @Put('supplier/:id/accept')
  @Roles(UserRole.SUPPLIER)
  @ApiOperation({ summary: 'Accept purchasing request' })
  async acceptRequest(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    const data = await this.service.acceptRequest(req.user.userId, id, body.notes);
    return { success: true, data, message: 'Request accepted' };
  }

  @Put('supplier/:id/reject')
  @Roles(UserRole.SUPPLIER)
  @ApiOperation({ summary: 'Reject purchasing request' })
  async supplierRejectRequest(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    const data = await this.service.rejectRequest(req.user.userId, id, body.reason);
    return { success: true, data, message: 'Request rejected' };
  }

  @Put('supplier/:id/counterpropose')
  @Roles(UserRole.SUPPLIER)
  @ApiOperation({ summary: 'Submit counterproposal' })
  async counterpropose(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    const data = await this.service.counterpropose(req.user.userId, id, body);
    return { success: true, data, message: 'Counterproposal submitted' };
  }
}
