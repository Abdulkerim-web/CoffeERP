import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as crypto from 'crypto';
import type { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole, UserStatus } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';
import {
  SalesRepresentativesService,
  SALES_REP_UPLOAD_DIR,
  ALLOWED_ID_MIMES,
  MAX_ID_FILE_SIZE_BYTES,
} from './sales-representatives.service';
import {
  CreateSalesRepDto,
  UpdateSalesRepDto,
  UpdateSalesRepStatusDto,
  CorrectCustomerAttributionDto,
} from './dto/sales-representatives.dto';

function createIdUploadMulterOptions() {
  return {
    storage: diskStorage({
      destination: SALES_REP_UPLOAD_DIR,
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase() || '.bin';
        cb(null, `rep-id-${Date.now()}-${crypto.randomUUID()}${ext}`);
      },
    }),
    limits: { fileSize: MAX_ID_FILE_SIZE_BYTES },
    fileFilter: (_req: any, file: Express.Multer.File, cb: any) => {
      if (!ALLOWED_ID_MIMES.has(file.mimetype)) {
        return cb(
          new BadRequestException(
            'Invalid file type. Only JPEG, PNG, WEBP, and PDF files are allowed.',
          ),
          false,
        );
      }
      cb(null, true);
    },
  };
}

@ApiTags('Sales Representatives')
@Controller({ path: 'sales-representatives', version: '1' })
export class SalesRepresentativesController {
  constructor(private readonly salesRepsService: SalesRepresentativesService) {}

  // ─── Public Registration Verification ────────────────────────────────────

  @Get('verify/:repCode')
  @SkipCustomerBlock()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify an active Sales Representative ID for customer registration (Public)' })
  async verifyCode(@Param('repCode') repCode: string) {
    const data = await this.salesRepsService.verifyByCode(repCode);
    return {
      success: true,
      data,
      message: 'Sales representative verified.',
    };
  }

  // ─── Protected Management Endpoints ──────────────────────────────────────

  @Post()
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @UseInterceptors(FileInterceptor('idDocument', createIdUploadMulterOptions()))
  @ApiConsumes('multipart/form-data', 'application/json')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new sales representative (auto-generates SR-XXX ID)' })
  async create(
    @Body() dto: CreateSalesRepDto,
    @CurrentUser('id') userId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const data = await this.salesRepsService.create(dto, userId, file);
    return {
      success: true,
      data,
      message: `Sales representative ${data.repCode} registered successfully.`,
    };
  }

  @Get()
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List all sales representatives with performance & commission summaries' })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: UserStatus,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: 'asc' | 'desc',
  ) {
    return this.salesRepsService.findAll({ page, limit, search, status, sortBy, order });
  }

  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get sales representative profile, metrics, and customer portfolio' })
  async findOne(@Param('id') id: string) {
    const data = await this.salesRepsService.findOne(id);
    return { success: true, data, message: 'Sales representative profile retrieved.' };
  }

  @Put(':id')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Update sales representative details' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateSalesRepDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.salesRepsService.update(id, dto, userId);
    return { success: true, data, message: 'Sales representative updated.' };
  }

  @Patch(':id/status')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Activate or deactivate a sales representative' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSalesRepStatusDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.salesRepsService.updateStatus(id, dto.status, userId, dto.reason);
    return { success: true, data, message: `Sales representative status set to ${dto.status}.` };
  }

  @Post(':id/id-document')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @UseInterceptors(FileInterceptor('file', createIdUploadMulterOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload or replace identification document for a sales representative' })
  async uploadIdDocument(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Please select an identification document file to upload.');
    }
    const data = await this.salesRepsService.attachIdDocument(id, file, userId);
    return { success: true, data, message: 'Identification document uploaded.' };
  }

  @Get(':id/id-document')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Securely view or download sales representative identification document' })
  async getIdDocument(
    @Param('id') id: string,
    @Query('download') download: string,
    @Res() res: Response,
  ) {
    const doc = await this.salesRepsService.getIdDocumentFile(id);
    const disposition = download === 'true' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(doc.fileName)}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(doc.fullPath);
  }

  @Put('customers/:customerId/attribution')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Documented manager-side correction of customer sales representative attribution' })
  async correctAttribution(
    @Param('customerId') customerId: string,
    @Body() dto: CorrectCustomerAttributionDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.salesRepsService.correctCustomerAttribution(customerId, dto, userId);
    return { success: true, data, message: 'Customer attribution updated and audited.' };
  }
}
