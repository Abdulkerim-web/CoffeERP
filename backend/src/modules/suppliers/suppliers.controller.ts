import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { SuppliersService } from './suppliers.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Suppliers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'suppliers', version: '1' })
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Register a new supplier' })
  async create(@Body() dto: CreateSupplierDto) {
    const data = await this.suppliersService.create(dto);
    return { success: true, data, message: 'Supplier registered successfully' };
  }

  @Get()
  @ApiOperation({ summary: 'List all active suppliers' })
  async findAll(@Query() query: PaginationDto) {
    return this.suppliersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get supplier detail with recent orders' })
  async findOne(@Param('id') id: string) {
    const data = await this.suppliersService.findOne(id);
    return { success: true, data, message: 'Supplier retrieved' };
  }

  @Put(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Update supplier information' })
  async update(@Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    const data = await this.suppliersService.update(id, dto);
    return { success: true, data, message: 'Supplier updated' };
  }

  @Put(':id/deactivate')
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Deactivate supplier' })
  async deactivate(@Param('id') id: string) {
    await this.suppliersService.deactivate(id);
    return { success: true, data: null, message: 'Supplier deactivated' };
  }

  @Get(':id/performance')
  @ApiOperation({ summary: 'Get supplier performance scorecard' })
  async getPerformance(@Param('id') id: string) {
    const data = await this.suppliersService.getPerformance(id);
    return { success: true, data, message: 'Performance data retrieved' };
  }

  @Get(':id/performance/detailed')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get detailed supplier performance analysis' })
  async getDetailedPerformance(@Param('id') id: string) {
    const data = await this.suppliersService.getDetailedPerformance(id);
    return { success: true, data, message: 'Detailed performance retrieved' };
  }

  @Post('compare')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Compare multiple suppliers' })
  async compareSuppliers(@Body() body: { supplierIds: string[] }) {
    const data = await this.suppliersService.compareSuppliers(body.supplierIds);
    return { success: true, data, message: 'Supplier comparison completed' };
  }
}
