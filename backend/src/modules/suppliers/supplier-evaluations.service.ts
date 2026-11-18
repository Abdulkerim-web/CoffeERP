import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';

@Injectable()
export class SupplierEvaluationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createEvaluation(dto: CreateEvaluationDto, evaluatedById: string) {
    // Validate supplier exists
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) {
      throw new NotFoundException(`Supplier '${dto.supplierId}' not found`);
    }

    // Validate at least one transaction reference is provided
    if (!dto.purchaseOrderId && !dto.receivingRecordId) {
      throw new BadRequestException('Either purchaseOrderId or receivingRecordId must be provided');
    }

    // Check for duplicate evaluation
    if (dto.purchaseOrderId || dto.receivingRecordId) {
      const existing = await this.prisma.supplierEvaluation.findFirst({
        where: {
          purchaseOrderId: dto.purchaseOrderId || null,
          receivingRecordId: dto.receivingRecordId || null,
        },
      });
      if (existing) {
        throw new ConflictException('This transaction has already been evaluated');
      }
    }

    // Validate transaction exists and is completed
    if (dto.purchaseOrderId) {
      const po = await this.prisma.purchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
      });
      if (!po) {
        throw new NotFoundException('Purchase order not found');
      }
      if (po.status !== 'COMPLETED' && po.status !== 'RECEIVED') {
        throw new BadRequestException('Cannot evaluate incomplete transaction');
      }
    }

    if (dto.receivingRecordId) {
      const receiving = await this.prisma.receivingRecord.findUnique({
        where: { id: dto.receivingRecordId },
      });
      if (!receiving) {
        throw new NotFoundException('Receiving record not found');
      }
      if (receiving.status === 'REJECTED') {
        throw new BadRequestException('Cannot evaluate rejected delivery');
      }
    }

    // Calculate overall rating (average of three categories)
    const overallRating = 
      (dto.beanQualityRating + dto.serviceRating + dto.timelinessRating) / 3;

    // Create evaluation
    const evaluation = await this.prisma.supplierEvaluation.create({
      data: {
        supplierId: dto.supplierId,
        evaluatedById,
        purchaseOrderId: dto.purchaseOrderId,
        receivingRecordId: dto.receivingRecordId,
        beanQualityRating: dto.beanQualityRating,
        serviceRating: dto.serviceRating,
        timelinessRating: dto.timelinessRating,
        overallRating,
        comments: dto.comments,
      },
      include: {
        supplier: true,
        evaluator: { select: { id: true, name: true, email: true } },
        purchase_order: true,
        receiving_record: true,
      },
    });

    // Update supplier aggregate ratings
    await this.recalculateSupplierRatings(dto.supplierId);

    return evaluation;
  }

  async recalculateSupplierRatings(supplierId: string) {
    const evaluations = await this.prisma.supplierEvaluation.findMany({
      where: { supplierId },
    });

    if (evaluations.length === 0) {
      // No evaluations - reset to zero
      await this.prisma.supplier.update({
        where: { id: supplierId },
        data: {
          avgBeanQuality: 0,
          avgService: 0,
          avgTimeliness: 0,
          rating: 0,
          totalEvaluations: 0,
        },
      });
      return;
    }

    // Calculate averages
    const avgBeanQuality =
      evaluations.reduce((sum, e) => sum + e.beanQualityRating, 0) / evaluations.length;
    const avgService =
      evaluations.reduce((sum, e) => sum + e.serviceRating, 0) / evaluations.length;
    const avgTimeliness =
      evaluations.reduce((sum, e) => sum + e.timelinessRating, 0) / evaluations.length;
    const overallRating = (avgBeanQuality + avgService + avgTimeliness) / 3;

    // Update supplier
    await this.prisma.supplier.update({
      where: { id: supplierId },
      data: {
        avgBeanQuality: Math.round(avgBeanQuality * 100) / 100,
        avgService: Math.round(avgService * 100) / 100,
        avgTimeliness: Math.round(avgTimeliness * 100) / 100,
        rating: Math.round(overallRating * 100) / 100,
        totalEvaluations: evaluations.length,
      },
    });
  }

  async getSupplierEvaluations(supplierId: string) {
    return this.prisma.supplierEvaluation.findMany({
      where: { supplierId },
      include: {
        evaluator: { select: { id: true, name: true, email: true } },
        purchase_order: { select: { id: true, orderNo: true, createdAt: true } },
        receiving_record: { select: { id: true, grnNo: true, receivedDate: true } },
      },
      orderBy: { evaluatedAt: 'desc' },
    });
  }

  async getEvaluationById(id: string) {
    const evaluation = await this.prisma.supplierEvaluation.findUnique({
      where: { id },
      include: {
        supplier: true,
        evaluator: { select: { id: true, name: true, email: true } },
        purchase_order: true,
        receiving_record: true,
      },
    });
    if (!evaluation) {
      throw new NotFoundException(`Evaluation '${id}' not found`);
    }
    return evaluation;
  }

  async getEvaluatableTransactions(supplierId: string) {
    // Get completed purchase orders without evaluation
    const orders = await this.prisma.purchaseOrder.findMany({
      where: {
        supplierId,
        OR: [{ status: 'COMPLETED' }, { status: 'RECEIVED' }],
        evaluations: { none: {} },
      },
      include: {
        receiving_records: true,
      },
    });

    // Get completed receiving records without evaluation
    const receivings = await this.prisma.receivingRecord.findMany({
      where: {
        supplierId,
        NOT: { status: 'REJECTED' },
        evaluations: { none: {} },
      },
      include: {
        purchase_orders: true,
        quality_inspections: true,
      },
    });

    return {
      orders,
      receivings,
    };
  }
}
