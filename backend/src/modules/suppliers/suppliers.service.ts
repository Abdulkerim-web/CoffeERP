import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSupplierDto) {
    const count = await this.prisma.supplier.count();
    const supplierId = `SUP-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.supplier.create({ data: { supplierId, ...dto } });
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc' } = query;
    const skip = (page - 1) * limit;
    const where: Prisma.SupplierWhereInput = {
      isActive: true,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { supplierId: { contains: search, mode: 'insensitive' } },
          { region: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [suppliers, total] = await Promise.all([
      this.prisma.supplier.findMany({ where, skip, take: limit, orderBy: { [sortBy]: order } }),
      this.prisma.supplier.count({ where }),
    ]);
    return paginate(suppliers, total, page, limit);
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        purchase_orders: { take: 5, orderBy: { createdAt: 'desc' } },
        receiving_records: { take: 5, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!supplier) throw new NotFoundException(`Supplier '${id}' not found.`);
    return supplier;
  }

  async update(id: string, dto: UpdateSupplierDto) {
    await this.findOne(id);
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.supplier.update({ where: { id }, data: { isActive: false } });
  }

  async getPerformance(id: string) {
    const supplier = await this.findOne(id);
    const [totalOrders, totalReceived, qualityInspections] = await Promise.all([
      this.prisma.purchaseOrder.count({ where: { supplierId: id } }),
      this.prisma.receivingRecord.count({ where: { supplierId: id } }),
      this.prisma.qualityInspection.findMany({
        where: { receiving_records: { supplierId: id } },
        select: { result: true },
      }),
    ]);
    const passed = qualityInspections.filter(q => q.result === 'PASSED').length;
    const passRate = qualityInspections.length > 0 ? (passed / qualityInspections.length) * 100 : 0;
    return {
      supplier: { id: supplier.id, name: supplier.name, supplierId: supplier.supplierId },
      totalOrders,
      totalDeliveries: totalReceived,
      qualityPassRate: Math.round(passRate),
      qualityInspections: qualityInspections.length,
      currentRating: supplier.rating,
    };
  }

  async getDetailedPerformance(id: string) {
    const supplier = await this.findOne(id);
    
    // Get all purchase orders
    const orders = await this.prisma.purchaseOrder.findMany({
      where: { supplierId: id },
      include: { receiving_records: true },
    });

    // Get all receiving records
    const receivings = await this.prisma.receivingRecord.findMany({
      where: { supplierId: id },
      include: { quality_inspections: true, purchase_orders: true },
    });

    // Calculate delivery performance
    const onTimeDeliveries = receivings.filter(r => {
      if (!r.purchase_orders?.deliveryDate) return true;
      return new Date(r.receivedDate) <= new Date(r.purchase_orders.deliveryDate);
    }).length;
    
    const onTimeDeliveryPct = receivings.length > 0 
      ? Math.round((onTimeDeliveries / receivings.length) * 100)
      : 0;

    // Calculate quality performance
    const qualityInspections = receivings
      .map(r => r.quality_inspections)
      .filter((q): q is NonNullable<typeof q> => q !== null);
    
    const passedInspections = qualityInspections.filter(q => q.result === 'PASSED').length;
    const qualityPassPct = qualityInspections.length > 0
      ? Math.round((passedInspections / qualityInspections.length) * 100)
      : 0;

    // Calculate commercial performance
    const totalOrderValue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalQuantityKg = orders.reduce((sum, o) => sum + o.quantityKg, 0);
    const avgPricePerKg = totalQuantityKg > 0 ? totalOrderValue / totalQuantityKg : 0;

    // Calculate overall performance score (weighted average)
    const performanceScore = Math.round(
      (onTimeDeliveryPct * 0.4) + (qualityPassPct * 0.4) + (supplier.rating * 20 * 0.2)
    );

    // Update supplier performance metrics
    await this.prisma.supplier.update({
      where: { id },
      data: {
        performanceScore,
        onTimeDeliveryPct,
        qualityPassPct,
        totalDeliveries: receivings.length,
        lastDeliveryDate: receivings.length > 0 
          ? receivings[0].receivedDate 
          : undefined,
      },
    });

    return {
      supplier: {
        id: supplier.id,
        name: supplier.name,
        supplierId: supplier.supplierId,
        rating: supplier.rating,
      },
      deliveryPerformance: {
        totalDeliveries: receivings.length,
        onTimeDeliveries,
        lateDeliveries: receivings.length - onTimeDeliveries,
        onTimeDeliveryPct,
      },
      qualityPerformance: {
        totalInspections: qualityInspections.length,
        passed: passedInspections,
        failed: qualityInspections.length - passedInspections,
        qualityPassPct,
      },
      commercialPerformance: {
        totalOrders: orders.length,
        totalOrderValue,
        totalQuantityKg: Math.round(totalQuantityKg),
        avgPricePerKg: Math.round(avgPricePerKg * 100) / 100,
      },
      overallPerformance: {
        performanceScore,
        rating: supplier.rating,
      },
    };
  }

  async compareSuppliers(supplierIds: string[]) {
    const comparisons = await Promise.all(
      supplierIds.map(id => this.getDetailedPerformance(id))
    );
    return comparisons;
  }
}
