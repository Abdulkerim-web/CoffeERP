import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { CreateSupplierWithAccountDto } from './dto/create-supplier-with-account.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSupplierDto) {
    const count = await this.prisma.supplier.count();
    const supplierId = `SUP-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.supplier.create({ data: { supplierId, ...dto } });
  }

  async createWithAccount(dto: CreateSupplierWithAccountDto) {
    // ═══════════════════════════════════════════════════════════════
    // GLOBAL UNIQUENESS VALIDATION
    // Check all fields that must be unique across the entire system
    // ═══════════════════════════════════════════════════════════════

    const validationErrors: string[] = [];

    // 1. Check USERNAME uniqueness (stored in users.employeeId)
    if (dto.createAccount && dto.username) {
      const existingUsername = await this.prisma.user.findUnique({
        where: { employeeId: dto.username.toLowerCase() },
      });
      if (existingUsername) {
        validationErrors.push(`Username '${dto.username}' is already registered in the system`);
      }
    }

    // 2. Check EMAIL uniqueness across users table
    const existingUserEmail = await this.prisma.user.findFirst({
      where: { 
        email: dto.email.toLowerCase(),
      },
    });
    if (existingUserEmail) {
      validationErrors.push(`Email '${dto.email}' is already registered to another user account`);
    }

    // 3. Check TIN NUMBER uniqueness across suppliers and customers
    if (dto.tinNumber) {
      const [existingSupplierTin, existingCustomerTin] = await Promise.all([
        this.prisma.supplier.findFirst({
          where: { 
            tinNumber: dto.tinNumber,
            isActive: true,
          },
          select: { name: true, supplierId: true },
        }),
        this.prisma.customer.findFirst({
          where: { 
            tinNumber: dto.tinNumber,
            isActive: true,
          },
          select: { name: true, customerId: true },
        }),
      ]);

      if (existingSupplierTin) {
        validationErrors.push(
          `TIN Number '${dto.tinNumber}' is already registered to supplier '${existingSupplierTin.name}' (${existingSupplierTin.supplierId})`
        );
      }
      if (existingCustomerTin) {
        validationErrors.push(
          `TIN Number '${dto.tinNumber}' is already registered to customer '${existingCustomerTin.name}' (${existingCustomerTin.customerId})`
        );
      }
    }

    // 4. Check REGISTRATION NUMBER uniqueness across suppliers
    if (dto.registrationNo) {
      const existingRegistration = await this.prisma.supplier.findFirst({
        where: { 
          registrationNo: dto.registrationNo,
          isActive: true,
        },
        select: { name: true, supplierId: true },
      });
      if (existingRegistration) {
        validationErrors.push(
          `Registration Number '${dto.registrationNo}' is already registered to supplier '${existingRegistration.name}' (${existingRegistration.supplierId})`
        );
      }
    }

    // 5. Check PHONE NUMBER uniqueness across suppliers and customers
    if (dto.phone && dto.phone.trim() !== '') {
      const normalizedPhone = dto.phone.trim();
      const [existingSupplierPhone, existingCustomerPhone] = await Promise.all([
        this.prisma.supplier.findFirst({
          where: { 
            phone: normalizedPhone,
            isActive: true,
          },
          select: { name: true, supplierId: true },
        }),
        this.prisma.customer.findFirst({
          where: { 
            phone: normalizedPhone,
            isActive: true,
          },
          select: { name: true, customerId: true },
        }),
      ]);

      if (existingSupplierPhone) {
        validationErrors.push(
          `Phone Number '${dto.phone}' is already registered to supplier '${existingSupplierPhone.name}' (${existingSupplierPhone.supplierId})`
        );
      }
      if (existingCustomerPhone) {
        validationErrors.push(
          `Phone Number '${dto.phone}' is already registered to customer '${existingCustomerPhone.name}' (${existingCustomerPhone.customerId})`
        );
      }
    }

    // Throw validation error with all conflicts
    if (validationErrors.length > 0) {
      throw new ConflictException({
        message: 'Cannot create supplier: duplicate values detected',
        errors: validationErrors,
      });
    }

    // ═══════════════════════════════════════════════════════════════
    // CREATE SUPPLIER WITH ACCOUNT
    // All validations passed, proceed with creation
    // ═══════════════════════════════════════════════════════════════

    const count = await this.prisma.supplier.count();
    const supplierId = `SUP-${String(count + 1).padStart(3, '0')}`;
    const employeeId = dto.username?.toLowerCase() || `SUP-USER-${String(count + 1).padStart(3, '0')}`;

    // Use transaction to ensure atomicity
    return this.prisma.$transaction(async (tx) => {
      // Create user account if requested
      let userId = null;
      if (dto.createAccount && dto.username && dto.password) {
        const hashedPassword = await bcrypt.hash(dto.password, 12);
        const user = await tx.user.create({
          data: {
            employeeId,
            name: dto.name,
            email: dto.email.toLowerCase(),
            phone: dto.phone || '',
            passwordHash: hashedPassword,
            role: 'SUPPLIER',
            status: 'ACTIVE',
            department: 'Supplier',
          },
        });
        userId = user.id;
      }

      // Create supplier profile
      const supplier = await tx.supplier.create({
        data: {
          supplierId,
          name: dto.name,
          contactPerson: dto.contactPerson,
          email: dto.email.toLowerCase(),
          phone: dto.phone,
          address: dto.address,
          region: dto.region,
          taxId: dto.taxId,
          tinNumber: dto.tinNumber,
          registrationNo: dto.registrationNo,
          businessType: dto.businessType,
          bankName: dto.bankName,
          bankAccountNo: dto.bankAccountNo,
          rating: 0,
          userId,
          origins: dto.origins || [],
          verificationStatus: 'PENDING',
          notes: dto.notes,
        },
        include: {
          user: true,
        },
      });

      return supplier;
    });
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
        user: { select: { id: true, email: true, status: true, lastLoginAt: true } },
        evaluations: { take: 5, orderBy: { evaluatedAt: 'desc' }, include: { evaluator: { select: { name: true } } } },
      },
    });
    if (!supplier) throw new NotFoundException(`Supplier '${id}' not found.`);
    return supplier;
  }

  async getComprehensiveProfile(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, status: true, lastLoginAt: true, createdAt: true } },
      },
    });
    if (!supplier) throw new NotFoundException(`Supplier '${id}' not found.`);

    // Get all procurement data
    const [purchaseRequests, purchaseOrders, receivingRecords, evaluations] = await Promise.all([
      this.prisma.purchaseRequest.findMany({
        where: { supplierId: id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.purchaseOrder.findMany({
        where: { supplierId: id },
        include: { receiving_records: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.receivingRecord.findMany({
        where: { supplierId: id },
        include: { 
          quality_inspections: true,
          purchase_orders: true,
        },
        orderBy: { receivedDate: 'desc' },
        take: 50,
      }),
      this.prisma.supplierEvaluation.findMany({
        where: { supplierId: id },
        include: {
          evaluator: { select: { id: true, name: true, email: true } },
          purchase_order: { select: { orderNo: true, createdAt: true } },
          receiving_record: { select: { grnNo: true, receivedDate: true } },
        },
        orderBy: { evaluatedAt: 'desc' },
      }),
    ]);

    // Calculate statistics
    const totalOrderValue = purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0);
    const totalQuantityKg = purchaseOrders.reduce((sum, po) => sum + po.quantityKg, 0);
    const completedOrders = purchaseOrders.filter(po => po.status === 'COMPLETED' || po.status === 'RECEIVED').length;
    
    const stats = {
      totalPurchaseRequests: purchaseRequests.length,
      pendingRequests: purchaseRequests.filter(pr => pr.supplierStatus === 'PENDING').length,
      acceptedRequests: purchaseRequests.filter(pr => pr.supplierStatus === 'ACCEPTED').length,
      totalPurchaseOrders: purchaseOrders.length,
      completedOrders,
      totalOrderValue,
      totalQuantityKg: Math.round(totalQuantityKg),
      avgPricePerKg: totalQuantityKg > 0 ? Math.round((totalOrderValue / totalQuantityKg) * 100) / 100 : 0,
      totalDeliveries: receivingRecords.length,
      totalEvaluations: evaluations.length,
    };

    return {
      supplier,
      stats,
      purchaseRequests,
      purchaseOrders,
      receivingRecords,
      evaluations,
    };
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
