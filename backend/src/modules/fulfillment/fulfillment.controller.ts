import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import {
  UserRole,
  FulfillmentPathType,
  FulfillmentStatus,
  PaymentSubmissionStatus,
} from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';
import { FulfillmentService } from './fulfillment.service';

const fulfillmentUploadDir = join(process.cwd(), 'uploads', 'fulfillment');

function createStorage() {
  return diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(fulfillmentUploadDir)) {
        fs.mkdirSync(fulfillmentUploadDir, { recursive: true });
      }
      cb(null, fulfillmentUploadDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = extname(file.originalname || '').toLowerCase() || '.bin';
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
    },
  });
}

function fileFilter(_req: any, file: any, cb: any) {
  const allowed = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new BadRequestException('Only PNG, JPG, WEBP, or PDF files are allowed.'), false);
}

@ApiTags('Order Fulfillment & Delivery Lifecycle')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'fulfillment', version: '1' })
export class FulfillmentController {
  constructor(private readonly svc: FulfillmentService) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // STOREKEEPER & MANAGER QUEUE
  // ═══════════════════════════════════════════════════════════════════════════

  @Get('queue')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.INVENTORY_MANAGER,
  )
  @ApiOperation({ summary: 'List order fulfillment tasks with status & path filters' })
  async getQueue(
    @Query('status') status?: FulfillmentStatus,
    @Query('pathType') pathType?: FulfillmentPathType,
    @Query('search') search?: string,
  ) {
    const data = await this.svc.getFulfillmentQueue({ status, pathType, search });
    return { success: true, data, message: 'Fulfillment queue retrieved' };
  }

  @Get(':id/eligible-lots')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.INVENTORY_MANAGER,
  )
  @ApiOperation({ summary: 'List eligible inventory lots for a fulfillment task' })
  async getEligibleLots(@Param('id') id: string) {
    const data = await this.svc.getEligibleLotsForFulfillment(id);
    return { success: true, data, message: 'Eligible lots retrieved' };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // DELIVERY PERSON WORKSPACE (MUST BE BEFORE :id)
  // ═══════════════════════════════════════════════════════════════════════════

  @Get('driver/my-deliveries')
  @Roles(UserRole.DELIVERY_DRIVER)
  @ApiOperation({ summary: 'List deliveries assigned to the authenticated Delivery Person' })
  async getDriverDeliveries(@CurrentUser('id') driverId: string) {
    const data = await this.svc.getDriverDeliveries(driverId);
    return { success: true, data, message: 'Driver deliveries retrieved' };
  }

  @Post('driver/:deliveryId/handover')
  @Roles(UserRole.DELIVERY_DRIVER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: createStorage(),
      fileFilter,
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Confirm physical custody handover or report weight discrepancy' })
  async confirmHandover(
    @Param('deliveryId') deliveryId: string,
    @CurrentUser('id') driverId: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const photoUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
    const data = await this.svc.confirmHandover(
      deliveryId,
      driverId,
      {
        receivedWeightKg: Number(body.receivedWeightKg),
        notes: body.notes,
      },
      photoUrl,
    );
    return { success: true, data, message: data.match ? 'Handover confirmed' : 'Handover discrepancy reported' };
  }

  @Post('driver/:deliveryId/start')
  @Roles(UserRole.DELIVERY_DRIVER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start delivery journey (requires confirmed/resolved handover)' })
  async startDelivery(
    @Param('deliveryId') deliveryId: string,
    @CurrentUser('id') driverId: string,
  ) {
    const data = await this.svc.startDelivery(deliveryId, driverId);
    return { success: true, data, message: 'Delivery started (IN_TRANSIT)' };
  }

  @Post('driver/:deliveryId/pod')
  @Roles(UserRole.DELIVERY_DRIVER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('podDocument', {
      storage: createStorage(),
      fileFilter,
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Submit Proof of Delivery (receiver name, signature and/or signed document/photo)' })
  async submitPod(
    @Param('deliveryId') deliveryId: string,
    @CurrentUser('id') driverId: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const podFileUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
    const data = await this.svc.submitPod(
      deliveryId,
      driverId,
      {
        recipientName: body.recipientName,
        deliveredQtyKg: body.deliveredQtyKg ? Number(body.deliveredQtyKg) : undefined,
        signatureData: body.signatureData,
        notes: body.notes,
      },
      podFileUrl,
    );
    return { success: true, data, message: 'Proof of Delivery submitted. Awaiting customer acceptance.' };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // DISCREPANCY RESOLUTION (MANAGER)
  // ═══════════════════════════════════════════════════════════════════════════

  @Post('discrepancies/:discrepancyId/resolve')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resolve a handover weight discrepancy with full audit trail' })
  async resolveDiscrepancy(
    @Param('discrepancyId') discrepancyId: string,
    @CurrentUser('id') managerId: string,
    @Body()
    body: {
      outcome: 'ACCEPT_DRIVER_WEIGHT' | 'RECOUNT_CONFIRMED' | 'ADJUST_ORDER_QTY' | 'CANCEL_DISPATCH';
      authorizedQtyKg?: number;
      reason: string;
      notes?: string;
    },
  ) {
    const data = await this.svc.resolveDiscrepancy(discrepancyId, managerId, body);
    return { success: true, data, message: 'Discrepancy resolved' };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CUSTOMER PORTAL: ACCEPT DELIVERY, REPORT PROBLEM, SUBMIT PAYMENT RECEIPT
  // ═══════════════════════════════════════════════════════════════════════════

  @Post('customer/orders/:orderId/accept')
  @SkipCustomerBlock()
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Customer accepts delivered coffee after reviewing POD' })
  async customerAccept(
    @Param('orderId') orderId: string,
    @CurrentUser('id') customerUserId: string,
    @Body() body: { acceptedQtyKg?: number; notes?: string },
  ) {
    const data = await this.svc.customerAcceptDelivery(orderId, customerUserId, body);
    return { success: true, data, message: 'Delivery accepted' };
  }

  @Post('customer/orders/:orderId/report-problem')
  @SkipCustomerBlock()
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: createStorage(),
      fileFilter,
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Customer reports a delivery problem' })
  async customerReportProblem(
    @Param('orderId') orderId: string,
    @CurrentUser('id') customerUserId: string,
    @Body() body: { category: string; details: string },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const photoUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
    const data = await this.svc.customerReportProblem(orderId, customerUserId, body, photoUrl);
    return { success: true, data, message: 'Delivery problem reported' };
  }

  @Post('customer/orders/:orderId/payment-receipt')
  @SkipCustomerBlock()
  @Roles(UserRole.CUSTOMER)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('receipt', {
      storage: createStorage(),
      fileFilter,
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Customer submits payment receipt evidence for Manager verification (no balance change yet)' })
  async customerSubmitPaymentReceipt(
    @Param('orderId') orderId: string,
    @CurrentUser('id') customerUserId: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a payment receipt image or PDF.');
    }
    const receiptUrl = `/api/uploads/fulfillment/${file.filename}`;
    const data = await this.svc.customerSubmitPaymentReceipt(
      orderId,
      customerUserId,
      {
        amount: Number(body.amount),
        paymentMethod: body.paymentMethod,
        paymentDate: body.paymentDate,
        bankReference: body.bankReference,
        notes: body.notes,
      },
      receiptUrl,
      file.originalname,
    );
    return { success: true, data, message: 'Payment receipt submitted for Manager review' };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MANAGER PAYMENT VERIFICATION & FINANCE POSTING QUEUES
  // ═══════════════════════════════════════════════════════════════════════════

  @Get('payment-submissions')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List customer payment submissions for Manager review or Finance posting' })
  async listPaymentSubmissions(@Query('status') status?: PaymentSubmissionStatus) {
    const data = await this.svc.listPaymentSubmissions(status);
    return { success: true, data, message: 'Payment submissions retrieved' };
  }

  @Post('payment-submissions/:id/review')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager verifies & approves (automatically posting financial transaction), rejects, or returns customer payment' })
  async reviewPaymentSubmission(
    @Param('id') id: string,
    @CurrentUser('id') managerId: string,
    @Body() body: { decision: 'APPROVE' | 'REJECT' | 'RETURN'; bankAccountId?: string; reason?: string; notes?: string },
  ) {
    const data = await this.svc.managerReviewPaymentSubmission(id, managerId, body);
    const msg =
      body.decision === 'APPROVE'
        ? 'Payment verified and posted to company account and Accounts Receivable'
        : `Payment submission ${body.decision.toLowerCase()}d`;
    return { success: true, data, message: msg };
  }

  @Post('payment-submissions/:id/post')
  @Roles(UserRole.ACCOUNTANT, UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finance atomically posts an approved payment submission to bank account and AR' })
  async postPaymentSubmission(
    @Param('id') id: string,
    @CurrentUser('id') financeUserId: string,
    @Body() body: { bankAccountId: string; notes?: string },
  ) {
    const data = await this.svc.financePostPayment(id, financeUserId, body);
    return { success: true, data, message: 'Payment posted atomically to bank account and Accounts Receivable' };
  }

  @Post('payment-submissions/:id/reconcile')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Safely reconcile a stale payment submission whose invoice is already settled in full' })
  async reconcilePaymentSubmission(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
  ) {
    const data = await this.svc.reconcileStalePaymentSubmission(id, actorId);
    return { success: true, data, message: 'Stale payment submission reconciled safely without duplicating transactions' };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FULFILLMENT DETAIL, STOREKEEPER PREP SUBMISSION, MANAGER REVIEW & DRIVER ASSIGN
  // ═══════════════════════════════════════════════════════════════════════════

  @Get(':id')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.INVENTORY_MANAGER,
  )
  @ApiOperation({ summary: 'Get full fulfillment record with revisions, delivery, and discrepancies' })
  async findOne(@Param('id') id: string) {
    const data = await this.svc.getFulfillmentById(id);
    return { success: true, data, message: 'Fulfillment record retrieved' };
  }

  @Post(':id/submit-preparation')
  @Roles(UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FilesInterceptor('photos', 5, {
      storage: createStorage(),
      fileFilter,
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Storekeeper submits weighed coffee preparation & lot allocation for Manager review' })
  async submitPreparation(
    @Param('id') id: string,
    @CurrentUser('id') storekeeperId: string,
    @Body() body: any,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    let lotAllocations = body.lotAllocations;
    if (typeof lotAllocations === 'string') {
      try {
        lotAllocations = JSON.parse(lotAllocations);
      } catch {
        throw new BadRequestException('Invalid lotAllocations JSON format.');
      }
    }
    const photoUrls = (files || []).map((f) => `/api/uploads/fulfillment/${f.filename}`);
    const data = await this.svc.submitPreparation(
      id,
      storekeeperId,
      {
        preparedQtyKg: Number(body.preparedQtyKg),
        grossWeightKg: body.grossWeightKg ? Number(body.grossWeightKg) : undefined,
        tareWeightKg: body.tareWeightKg ? Number(body.tareWeightKg) : undefined,
        netWeightKg: Number(body.netWeightKg),
        bagCount: Number(body.bagCount),
        bagDetails: body.bagDetails,
        lotAllocations,
        notes: body.notes,
      },
      photoUrls,
    );
    return { success: true, data, message: 'Preparation submitted for Manager review' };
  }

  @Post(':id/review')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager approves, returns for correction, or rejects Storekeeper preparation' })
  async reviewPreparation(
    @Param('id') id: string,
    @CurrentUser('id') managerId: string,
    @Body() body: { decision: 'APPROVE' | 'RETURN' | 'REJECT'; reason?: string },
  ) {
    const data = await this.svc.reviewPreparation(id, managerId, body);
    return { success: true, data, message: `Preparation ${body.decision.toLowerCase()}d` };
  }

  @Post(':id/assign-driver')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Manager assigns an eligible Delivery Person to an approved fulfillment' })
  async assignDriver(
    @Param('id') id: string,
    @CurrentUser('id') managerId: string,
    @Body()
    body: {
      driverId: string;
      vehicleNo?: string;
      scheduledDate?: string;
      deliveryAddress?: string;
      notes?: string;
    },
  ) {
    const data = await this.svc.assignDriver(id, managerId, body);
    return { success: true, data, message: 'Delivery Person assigned' };
  }

  @Post(':id/reassign-driver')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manager reassigns Delivery Person on an un-dispatched delivery' })
  async reassignDriver(
    @Param('id') id: string,
    @CurrentUser('id') managerId: string,
    @Body()
    body: {
      driverId: string;
      vehicleNo?: string;
      scheduledDate?: string;
      deliveryAddress?: string;
      notes?: string;
    },
  ) {
    const data = await this.svc.reassignDriver(id, managerId, body);
    return { success: true, data, message: 'Delivery Person reassigned' };
  }
}
