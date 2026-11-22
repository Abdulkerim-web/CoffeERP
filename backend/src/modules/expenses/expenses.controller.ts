import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Expenses')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'expenses', version: '1' })
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}


  @Get('categories')
  async getCategories() {
    const data = await this.expensesService.getCategories();
    return { success: true, data, message: 'Categories retrieved' };
  }

  @Post()
  @ApiOperation({ summary: 'Submit a new expense claim' })
  async create(@Body() dto: CreateExpenseDto, @CurrentUser('id') userId: string) {
    const data = await this.expensesService.create(dto, userId);
    return { success: true, data, message: 'Expense submitted' };
  }

  @Get()
  @ApiOperation({ summary: 'List all expense records' })
  async findAll(@Query() query: PaginationDto) { return this.expensesService.findAll(query); }

  @Put(':id/approve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve expense claim' })
  async approve(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.expensesService.approve(id, userId);
    return { success: true, data, message: 'Expense approved' };
  }

  @Put(':id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject expense claim' })
  async reject(@Param('id') id: string, @CurrentUser('id') userId: string, @Body('reason') reason: string) {
    const data = await this.expensesService.reject(id, userId, reason);
    return { success: true, data, message: 'Expense rejected' };
  }

  @Put(':id/pay')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark approved expense as paid and debit bank account' })
  async pay(
    @Param('id') id: string,
    @Body() body: { bankAccountId?: string; paymentMethod?: string; reference?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.expensesService.markPaid(id, body, userId);
    return { success: true, data, message: 'Expense marked as paid and treasury updated' };
  }

  @Get('summary')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Monthly expense summary by category' })
  async summary(@Query('month') month: number, @Query('year') year: number) {
    const data = await this.expensesService.getSummary(Number(month) || new Date().getMonth() + 1, Number(year) || new Date().getFullYear());
    return { success: true, data, message: 'Summary generated' };
  }
}
