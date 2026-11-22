import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Customers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'customers', version: '1' })
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.SALES_REP)
  @ApiOperation({ summary: 'Register a new customer' })
  async create(@Body() dto: CreateCustomerDto) {
    const data = await this.customersService.create(dto);
    return { success: true, data, message: 'Customer registered' };
  }

  @Get()
  @ApiOperation({ summary: 'List all customers' })
  async findAll(@Query() query: PaginationDto) {
    return this.customersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get customer detail with branches and receivables' })
  async findOne(@Param('id') id: string) {
    const data = await this.customersService.findOne(id);
    return { success: true, data, message: 'Customer retrieved' };
  }

  @Put(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.SALES_REP)
  @ApiOperation({ summary: 'Update customer info' })
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    const data = await this.customersService.update(id, dto);
    return { success: true, data, message: 'Customer updated' };
  }

  @Post(':id/branches')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.SALES_REP)
  @ApiOperation({ summary: 'Add a branch to customer' })
  async addBranch(@Param('id') id: string, @Body() body: { branchName: string; address: string; phone?: string; contactPerson?: string; isMain?: boolean }) {
    const data = await this.customersService.addBranch(id, body);
    return { success: true, data, message: 'Branch added' };
  }

  @Put(':id/assign-rep')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Assign a sales rep to this customer' })
  async assignRep(@Param('id') id: string, @Body('userId') userId: string) {
    const data = await this.customersService.assignSalesRep(id, userId);
    return { success: true, data, message: 'Sales rep assigned' };
  }

  @Get(':id/receivables')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT, UserRole.SALES_REP)
  @ApiOperation({ summary: 'Get outstanding receivables for customer' })
  async getReceivables(@Param('id') id: string) {
    const data = await this.customersService.getReceivables(id);
    return { success: true, data, message: 'Receivables retrieved' };
  }

  @Get(':id/orders')
  @ApiOperation({ summary: 'Get customer order history with product lines and approvals' })
  async getCustomerOrders(@Param('id') id: string) {
    const data = await this.customersService.getCustomerOrders(id);
    return { success: true, data, message: 'Customer order history retrieved' };
  }
}
