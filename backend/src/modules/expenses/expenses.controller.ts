import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import { UserRole } from '@prisma/client';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

const expenseUploadDir = join(process.cwd(), 'uploads', 'expenses');

function createExpenseStorage() {
  return diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(expenseUploadDir)) {
        fs.mkdirSync(expenseUploadDir, { recursive: true });
      }
      cb(null, expenseUploadDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = extname(file.originalname || '').toLowerCase() || '.bin';
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
    },
  });
}

function expenseFileFilter(_req: any, file: any, cb: any) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new BadRequestException('Only PNG, JPG, WEBP, or PDF attachments are allowed.'), false);
}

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
  @Roles(UserRole.ACCOUNTANT)
  @UseInterceptors(
    FileInterceptor('receipt', {
      storage: createExpenseStorage(),
      fileFilter: expenseFileFilter,
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Accountant registers and submits a new expense claim for Manager approval' })
  async create(
    @Body() dto: CreateExpenseDto,
    @CurrentUser('id') userId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const receiptUrl = file ? `/api/uploads/expenses/${file.filename}` : dto.receiptUrl;
    const data = await this.expensesService.create({ ...dto, receiptUrl }, userId);
    return { success: true, data, message: 'Expense submitted for Manager approval' };
  }

  @Put(':id/resubmit')
  @Roles(UserRole.ACCOUNTANT)
  @UseInterceptors(
    FileInterceptor('receipt', {
      storage: createExpenseStorage(),
      fileFilter: expenseFileFilter,
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accountant corrects and resubmits a rejected expense' })
  async resubmit(
    @Param('id') id: string,
    @Body() dto: CreateExpenseDto,
    @CurrentUser('id') userId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const receiptUrl = file ? `/api/uploads/expenses/${file.filename}` : dto.receiptUrl;
    const data = await this.expensesService.resubmit(id, { ...dto, receiptUrl }, userId);
    return { success: true, data, message: 'Expense corrected and resubmitted for Manager approval' };
  }

  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List all expense records' })
  async findAll(@Query() query: PaginationDto) {
    return this.expensesService.findAll(query);
  }

  @Put(':id/approve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager approves pending expense claim' })
  async approve(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.expensesService.approve(id, userId);
    return { success: true, data, message: 'Expense approved' };
  }

  @Put(':id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager rejects pending expense claim with mandatory reason' })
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
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Monthly expense summary by category' })
  async summary(@Query('month') month: number, @Query('year') year: number) {
    const data = await this.expensesService.getSummary(
      Number(month) || new Date().getMonth() + 1,
      Number(year) || new Date().getFullYear(),
    );
    return { success: true, data, message: 'Summary generated' };
  }
}
