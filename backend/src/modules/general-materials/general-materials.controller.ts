import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as crypto from 'crypto';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { MaterialCategory, MaterialPurchaseStatus, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GeneralMaterialsService, MATERIAL_UPLOAD_DIR } from './general-materials.service';

@ApiTags('General Materials Procurement & Inventory')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'general-materials', version: '1' })
export class GeneralMaterialsController {
  constructor(private readonly svc: GeneralMaterialsService) {}

  @Get('summary')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Get general materials inventory & procurement summary' })
  async getSummary() {
    const data = await this.svc.getMaterialsSummary();
    return { success: true, data, message: 'Summary retrieved.' };
  }

  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List general materials inventory' })
  async findAll(
    @Query('category') category?: MaterialCategory,
    @Query('search') search?: string,
    @Query('lowStockOnly') lowStockOnly?: string,
  ) {
    const data = await this.svc.findAllMaterials({ category, search, lowStockOnly });
    return { success: true, data, message: 'Materials retrieved.' };
  }

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new general material item' })
  async createMaterial(
    @Body() body: { name: string; category: MaterialCategory; unitOfMeasure: string; reorderThreshold?: number; storageLocation?: string; packingMaterialId?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.svc.createMaterial(body, userId);
    return { success: true, data, message: 'Material item created.' };
  }

  @Get('purchases')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List general material purchases' })
  async findPurchases(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: MaterialPurchaseStatus,
    @Query('search') search?: string,
  ) {
    return this.svc.findAllPurchases({ page, limit, status, search });
  }

  @Post('purchases')
  @Roles(UserRole.ACCOUNTANT, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @UseInterceptors(
    FileInterceptor('document', {
      storage: diskStorage({
        destination: MATERIAL_UPLOAD_DIR,
        filename: (_req, file, cb) => {
          const ext = path.extname(file.originalname).toLowerCase() || '.bin';
          cb(null, `mat-inv-${Date.now()}-${crypto.randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a general material purchase and submit for Manager approval' })
  async createPurchase(
    @Body() body: any,
    @CurrentUser('id') userId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const data = await this.svc.createPurchase(body, userId, file);
    return { success: true, data, message: 'Material purchase submitted for Manager approval.' };
  }

  @Post('purchases/:id/approve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager approves material purchase and posts to inventory' })
  async approvePurchase(@Param('id') id: string, @CurrentUser('id') managerId: string) {
    const data = await this.svc.approvePurchase(id, managerId);
    return { success: true, data, message: 'Material purchase approved and added to inventory.' };
  }

  @Post('purchases/:id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager rejects material purchase' })
  async rejectPurchase(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') managerId: string,
  ) {
    const data = await this.svc.rejectOrReturnPurchase(id, managerId, 'REJECTED', reason);
    return { success: true, data, message: 'Material purchase rejected.' };
  }

  @Post('purchases/:id/return')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager returns material purchase for correction' })
  async returnPurchase(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') managerId: string,
  ) {
    const data = await this.svc.rejectOrReturnPurchase(id, managerId, 'RETURNED', reason);
    return { success: true, data, message: 'Material purchase returned for correction.' };
  }

  @Post(':id/consume')
  @Roles(UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue or consume general material from inventory' })
  async consume(
    @Param('id') id: string,
    @Body() body: { quantity: number; reference?: string; notes?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.svc.consumeMaterial(id, Number(body.quantity), userId, body.reference, body.notes);
    return { success: true, data, message: 'Material consumption recorded.' };
  }

  @Get('movements')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.INVENTORY_MANAGER, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List material stock movements' })
  async getMovements(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('materialId') materialId?: string,
  ) {
    return this.svc.getMovements({ page, limit, materialId });
  }
}
