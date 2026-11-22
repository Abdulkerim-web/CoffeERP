import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ApproveOrderDto } from './dto/approve-order.dto';
import { RejectOrderDto } from './dto/reject-order.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { OrderStatus, UserRole, RoastLevel, NotificationType } from '@prisma/client';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  // ═══════════════════════════════════════════════════════════
  //  ORDER CREATION WITH AUTHORITATIVE TOTALS & VALIDATION
  // ═══════════════════════════════════════════════════════════

  async create(dto: CreateOrderDto, createdById: string) {
    // 1. Verify customer
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });
    if (!customer || !customer.isActive) {
      throw new BadRequestException('Invalid or inactive customer selected.');
    }

    if (!dto.lineItems || dto.lineItems.length === 0) {
      throw new BadRequestException('An order must contain at least one product line item.');
    }

    // 2. Validate all product line items against authoritative reference models
    const lineItemsData: any[] = [];
    let subtotal = 0;

    for (const item of dto.lineItems) {
      // Origin check
      const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: item.originId } });
      if (!origin) throw new BadRequestException(`Coffee origin ${item.originId} not found.`);

      // Package size check
      const pkgSize = await this.prisma.packageSize.findUnique({ where: { id: item.packageSizeId } });
      if (!pkgSize || !pkgSize.isActive) {
        throw new BadRequestException(`Package size ${item.packageSizeId} not found or inactive.`);
      }

      // Material check (if specified)
      if (item.packagingMaterialId) {
        const mat = await this.prisma.packingMaterial.findUnique({ where: { id: item.packagingMaterialId } });
        if (!mat) throw new BadRequestException(`Packaging material ${item.packagingMaterialId} not found.`);
      }

      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new BadRequestException('Package quantity must be a positive integer.');
      }

      const price = Number(item.unitPrice);
      if (!Number.isFinite(price) || price <= 0) {
        throw new BadRequestException('Unit price must be a positive number.');
      }

      const lineTotal = Number((qty * price).toFixed(2));
      const totalWeightKg = Number((qty * pkgSize.weightKg).toFixed(2));

      lineItemsData.push({
        originId: item.originId,
        roastLevel: item.roastLevel,
        packageSizeId: item.packageSizeId,
        productForm: item.productForm || 'WHOLE_BEAN',
        packagingMaterialId: item.packagingMaterialId || null,
        quantity: qty,
        weightKg: totalWeightKg,
        unitPrice: price,
        lineTotal,
      });

      subtotal += lineTotal;
    }

    subtotal = Number(subtotal.toFixed(2));
    const taxAmount = Number((subtotal * 0.15).toFixed(2)); // Standard 15% VAT
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    // 3. Collision-free Order Number generation: ORD-YYYY-XXXX
    const currentYear = new Date().getFullYear();
    const lastOrder = await this.prisma.order.findFirst({
      where: { orderNo: { startsWith: `ORD-${currentYear}-` } },
      orderBy: { createdAt: 'desc' },
      select: { orderNo: true },
    });

    let nextNum = 1;
    if (lastOrder?.orderNo) {
      const parts = lastOrder.orderNo.split('-');
      const lastSeq = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastSeq)) nextNum = lastSeq + 1;
    }

    let orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    while (await this.prisma.order.findUnique({ where: { orderNo } })) {
      nextNum++;
      orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    }

    const initialStatus = dto.submitForApproval ? OrderStatus.PENDING_APPROVAL : OrderStatus.DRAFT;

    const order = await this.prisma.order.create({
      data: {
        orderNo,
        createdById,
        customerId: dto.customerId,
        branchId: dto.branchId || null,
        status: initialStatus,
        deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : undefined,
        deliveryAddress: dto.deliveryAddress || customer.address || undefined,
        customerInstructions: dto.customerInstructions || null,
        paymentTerms: dto.paymentTerms || `NET_${customer.paymentTermsDays || 30}`,
        notes: dto.notes || null,
        subtotal,
        taxAmount,
        totalAmount,
        order_line_items: { create: lineItemsData },
      },
      include: {
        customers: { select: { id: true, name: true, customerId: true, phone: true } },
        order_line_items: {
          include: {
            coffee_origins: { select: { id: true, name: true, code: true } },
            package_sizes: { select: { id: true, name: true, weightKg: true } },
            packing_materials: { select: { id: true, name: true } },
          },
        },
        users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
      },
    });

    // If submitted for approval, trigger notification to managers
    if (initialStatus === OrderStatus.PENDING_APPROVAL) {
      await this.notifyManagers(
        'NEW_ORDER_SUBMITTED',
        `New Sales Order ${order.orderNo} submitted for approval by ${order.users_orders_createdByIdTousers.name}. Total: ETB ${totalAmount.toLocaleString()}`,
        'Order',
        order.id,
      );
    }

    return order;
  }

  // ═══════════════════════════════════════════════════════════
  //  LIST & QUERY ORDERS
  // ═══════════════════════════════════════════════════════════

  async findAll(query: PaginationDto & { status?: OrderStatus; customerId?: string }, userId: string, userRole: UserRole) {
    const { page = 1, limit = 20, search, status, customerId } = query as any;
    const skip = (page - 1) * limit;

    let where: any = {};

    // Role-based visibility: Sales reps see orders they created or for their assigned customers
    if (userRole === UserRole.SALES_REP) {
      const myCustomers = await this.prisma.customerSalesRep.findMany({
        where: { userId, isActive: true },
        select: { customerId: true },
      });
      const customerIds = myCustomers.map((c) => c.customerId);
      where.OR = [
        { createdById: userId },
        ...(customerIds.length > 0 ? [{ customerId: { in: customerIds } }] : []),
      ];
    }

    if (status) where.status = status;
    if (customerId) where.customerId = customerId;

    if (search) {
      where.OR = [
        { orderNo: { contains: search, mode: 'insensitive' } },
        { customers: { name: { contains: search, mode: 'insensitive' } } },
        { deliveryAddress: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customers: { select: { id: true, name: true, customerId: true, phone: true } },
          users_orders_createdByIdTousers: { select: { id: true, name: true } },
          users_orders_approvedByIdTousers: { select: { id: true, name: true } },
          _count: { select: { order_line_items: true, inventory_reservations: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return paginate(orders, total, page, limit);
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        customers: true,
        customer_branches: true,
        order_line_items: {
          include: {
            coffee_origins: true,
            package_sizes: true,
            packing_materials: true,
          },
        },
        users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
        users_orders_confirmedByIdTousers: { select: { id: true, name: true, email: true } },
        users_orders_approvedByIdTousers: { select: { id: true, name: true, email: true } },
        users_orders_rejectedByIdTousers: { select: { id: true, name: true, email: true } },
        inventory_reservations: {
          include: {
            inventory_lots: {
              select: {
                id: true,
                lotNo: true,
                type: true,
                productForm: true,
                packageCount: true,
                totalWeightKg: true,
                availableWeightKg: true,
                reservedWeightKg: true,
                warehouses: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
        delivery_records: true,
        customer_receivables: true,
      },
    });

    if (!order) throw new NotFoundException(`Order '${id}' not found.`);
    return order;
  }

  // ═══════════════════════════════════════════════════════════
  //  FINISHED GOODS STOCK AVAILABILITY & FEASIBILITY CHECKS
  // ═══════════════════════════════════════════════════════════

  /**
   * Search finished goods inventory matching order criteria (product form, origin, roast, size, material)
   */
  async getFinishedGoodsAvailability(query: {
    productForm?: string;
    originId?: string;
    roastLevel?: RoastLevel;
    packageSizeId?: string;
    packagingMaterialId?: string;
    quantity?: number;
  }) {
    const where: any = {
      type: 'PACKED',
      isActive: true,
      availableWeightKg: { gt: 0 },
    };

    if (query.productForm) where.productForm = query.productForm;
    if (query.originId) where.originId = query.originId;
    if (query.roastLevel) where.roastLevel = query.roastLevel;
    if (query.packageSizeId) where.packageSizeId = query.packageSizeId;
    if (query.packagingMaterialId) where.packagingMaterialId = query.packagingMaterialId;

    const matchingLots = await this.prisma.inventoryLot.findMany({
      where,
      orderBy: { createdAt: 'asc' }, // FIFO
      include: {
        coffee_origins: { select: { id: true, name: true, code: true } },
        package_sizes: { select: { id: true, name: true, weightKg: true } },
        packing_materials: { select: { id: true, name: true } },
        warehouses: { select: { id: true, name: true, code: true } },
      },
    });

    const totalAvailablePackages = matchingLots.reduce((s, l) => {
      const pkgWeight = l.package_sizes?.weightKg || (l.totalWeightKg && l.packageCount ? l.totalWeightKg / l.packageCount : 1.0);
      const availPkgs = pkgWeight > 0 ? Math.floor((l.availableWeightKg + 0.0001) / pkgWeight) : (l.packageCount || 0);
      return s + availPkgs;
    }, 0);
    const totalAvailableKg = Number(matchingLots.reduce((s, l) => s + l.availableWeightKg, 0).toFixed(2));

    const requestedQty = Number(query.quantity || 0);
    const isShortage = requestedQty > 0 && totalAvailablePackages < requestedQty;
    const shortageQuantity = isShortage ? requestedQty - totalAvailablePackages : 0;

    return {
      matchingLots,
      totalAvailablePackages,
      totalAvailableKg,
      requestedQuantity: requestedQty,
      isShortage,
      shortageQuantity,
      availabilityStatus: isShortage
        ? totalAvailablePackages > 0
          ? 'PARTIALLY_AVAILABLE'
          : 'OUT_OF_STOCK'
        : 'FULLY_AVAILABLE',
    };
  }

  /**
   * Check feasibility of all product lines in a sales order against finished goods
   */
  async checkFeasibility(id: string) {
    const order = await this.findOne(id);
    const checks = await Promise.all(
      order.order_line_items.map(async (item: any) => {
        const availability = await this.getFinishedGoodsAvailability({
          productForm: item.productForm,
          originId: item.originId,
          roastLevel: item.roastLevel,
          packageSizeId: item.packageSizeId,
          packagingMaterialId: item.packagingMaterialId || undefined,
          quantity: item.quantity,
        });

        return {
          lineItemId: item.id,
          productForm: item.productForm,
          origin: item.coffee_origins?.name,
          roastLevel: item.roastLevel,
          packageSize: item.package_sizes?.name,
          packagingMaterial: item.packing_materials?.name || 'Standard',
          requestedPackages: item.quantity,
          requestedWeightKg: item.weightKg,
          availablePackages: availability.totalAvailablePackages,
          availableWeightKg: availability.totalAvailableKg,
          isShortage: availability.isShortage,
          shortagePackages: availability.shortageQuantity,
          status: availability.availabilityStatus,
          feasible: !availability.isShortage,
        };
      }),
    );

    const allFeasible = checks.every((c) => c.feasible);
    return {
      orderId: id,
      orderNo: order.orderNo,
      checks,
      allFeasible,
      overallStatus: allFeasible ? 'READY_TO_RESERVE' : 'STOCK_SHORTAGE',
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  ORDER WORKFLOW: SUBMIT, APPROVE, REJECT, CANCEL
  // ═══════════════════════════════════════════════════════════

  /**
   * Sales Staff: Submit a DRAFT or REJECTED order for Manager approval
   */
  async submitForApproval(id: string, userId: string) {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.DRAFT && order.status !== OrderStatus.REJECTED) {
      throw new BadRequestException(`Cannot submit order in status "${order.status}" for approval.`);
    }

    if (order.order_line_items.length === 0) {
      throw new BadRequestException('Cannot submit an order with zero product lines.');
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        status: OrderStatus.PENDING_APPROVAL,
        cancellationReason: null, // Clear any prior rejection reason
      },
      include: { customers: true, users_orders_createdByIdTousers: true },
    });

    await this.notifyManagers(
      'NEW_ORDER_SUBMITTED',
      `Sales Order ${order.orderNo} submitted for manager approval. Total: ETB ${order.totalAmount.toLocaleString()}`,
      'Order',
      order.id,
    );

    return updated;
  }

  /**
   * Manager: Approve order and atomically reserve finished goods inventory
   */
  async approve(id: string, managerId: string, dto?: ApproveOrderDto) {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.PENDING_APPROVAL && order.status !== OrderStatus.DRAFT) {
      throw new BadRequestException(`Cannot approve order in status "${order.status}". Only PENDING_APPROVAL orders can be approved.`);
    }

    const autoReserve = dto?.autoReserve !== false;

    return this.prisma.$transaction(
      async (tx) => {
        // 1. If autoReserve requested, perform atomic finished goods reservations
        let finalStatus: OrderStatus = OrderStatus.APPROVED;

        if (autoReserve) {
          const reservationResult = await this.reserveInventoryForOrder(order, tx);
          finalStatus = reservationResult.fullyReserved ? OrderStatus.CONFIRMED : OrderStatus.APPROVED;
        }

        // 2. Update order record with approval timestamp and manager ID
        const updated = await tx.order.update({
          where: { id },
          data: {
            status: finalStatus,
            approvedById: managerId,
            approvedAt: new Date(),
            confirmedById: managerId,
            confirmedAt: new Date(),
            notes: dto?.notes ? (order.notes ? `${order.notes}\nManager: ${dto.notes}` : `Manager: ${dto.notes}`) : order.notes,
          },
          include: {
            customers: true,
            order_line_items: true,
            inventory_reservations: true,
          },
        });

        return updated;
      },
      { maxWait: 15000, timeout: 35000 },
    );
  }

  /**
   * Manager: Reject order with mandatory rejection reason
   */
  async reject(id: string, managerId: string, dto: RejectOrderDto) {
    const order = await this.findOne(id);

    if (order.status !== OrderStatus.PENDING_APPROVAL && order.status !== OrderStatus.DRAFT) {
      throw new BadRequestException(`Cannot reject order in status "${order.status}". Only PENDING_APPROVAL orders can be rejected.`);
    }

    if (!dto.reason || dto.reason.trim().length < 5) {
      throw new BadRequestException('A valid rejection reason (at least 5 characters) is mandatory.');
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        status: OrderStatus.REJECTED,
        rejectedById: managerId,
        rejectedAt: new Date(),
        rejectionReason: dto.reason.trim(),
      },
      include: { customers: true, users_orders_createdByIdTousers: true },
    });

    // Notify creator
    await this.prisma.notification.create({
      data: {
        userId: order.createdById,
        type: NotificationType.APPROVAL,
        title: `Order ${order.orderNo} Rejected`,
        message: `Your order was rejected by management: "${dto.reason}"`,
        entityType: 'Order',
        entityId: order.id,
      },
    }).catch(() => {});

    return updated;
  }

  /**
   * Cancel order and atomically release any active inventory reservations
   */
  async cancel(id: string, userId: string, reason?: string) {
    const order = await this.findOne(id);

    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Order is already cancelled.');
    }
    if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.PAID) {
      throw new BadRequestException(`Cannot cancel completed order in status "${order.status}".`);
    }

    return this.prisma.$transaction(
      async (tx) => {
        // 1. Release all active inventory reservations
        await this.releaseInventoryReservations(id, tx);

        // 2. Set order to CANCELLED
        return tx.order.update({
          where: { id },
          data: {
            status: OrderStatus.CANCELLED,
            cancellationReason: reason || 'Cancelled by user',
            cancelledAt: new Date(),
          },
        });
      },
      { maxWait: 15000, timeout: 30000 },
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  ATOMIC INVENTORY RESERVATION & FIFO RELEASE
  // ═══════════════════════════════════════════════════════════

  /**
   * Reserve finished goods inventory for an order using FIFO allocation.
   * Strictly matches: type: 'PACKED', productForm, originId, roastLevel, packageSizeId, packagingMaterialId.
   */
  private async reserveInventoryForOrder(order: any, tx: any): Promise<{ fullyReserved: boolean }> {
    let allLinesFullyReserved = true;

    for (const lineItem of order.order_line_items) {
      const requiredKg = lineItem.weightKg;
      const requiredPackages = lineItem.quantity;

      // Find matching finished goods lots using FIFO (oldest first)
      const matchingLots = await tx.inventoryLot.findMany({
        where: {
          type: 'PACKED',
          productForm: lineItem.productForm,
          originId: lineItem.originId,
          roastLevel: lineItem.roastLevel,
          packageSizeId: lineItem.packageSizeId,
          ...(lineItem.packagingMaterialId ? { packagingMaterialId: lineItem.packagingMaterialId } : {}),
          isActive: true,
          availableWeightKg: { gt: 0 },
        },
        orderBy: { createdAt: 'asc' }, // Strict FIFO
      });

      let remainingWeightKg = requiredKg;
      let remainingPackages = requiredPackages;

      for (const lot of matchingLots) {
        if (remainingWeightKg <= 0.01) break;

        const reserveKg = Math.min(lot.availableWeightKg, remainingWeightKg);
        const lotUnitWeight = (lot.totalWeightKg && lot.packageCount) ? lot.totalWeightKg / lot.packageCount : 1.0;
        const lotAvailBags = lotUnitWeight > 0 ? Math.floor((lot.availableWeightKg + 0.0001) / lotUnitWeight) : (lot.packageCount || remainingPackages);
        const reserveBags = Math.min(lotAvailBags, remainingPackages);

        // Atomic reservation update:
        // Decrement availableWeightKg and increment reservedWeightKg
        const updateRes = await tx.inventoryLot.updateMany({
          where: {
            id: lot.id,
            availableWeightKg: { gte: reserveKg },
          },
          data: {
            availableWeightKg: { decrement: reserveKg },
            reservedWeightKg: { increment: reserveKg },
          },
        });

        if (updateRes.count === 0) {
          throw new BadRequestException(
            `Concurrent reservation conflict on finished goods lot ${lot.lotNo}. Stock was allocated by a competing order.`,
          );
        }

        // Create formal InventoryReservation record
        await tx.inventoryReservation.create({
          data: {
            lotId: lot.id,
            orderId: order.id,
            quantityKg: reserveKg,
            packageCount: reserveBags,
            status: 'ACTIVE',
          },
        });

        remainingWeightKg -= reserveKg;
        remainingPackages -= reserveBags;
      }

      if (remainingWeightKg > 0.05) {
        allLinesFullyReserved = false;
      }
    }

    return { fullyReserved: allLinesFullyReserved };
  }

  /**
   * Release active inventory reservations when order is cancelled or revised
   */
  private async releaseInventoryReservations(orderId: string, tx: any) {
    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
    });

    for (const res of reservations) {
      // Atomic restoration: available + qty, reserved - qty
      await tx.inventoryLot.update({
        where: { id: res.lotId },
        data: {
          availableWeightKg: { increment: res.quantityKg },
          reservedWeightKg: { decrement: res.quantityKg },
        },
      });

      await tx.inventoryReservation.update({
        where: { id: res.id },
        data: { status: 'RELEASED' },
      });
    }
  }

  /**
   * Get active inventory reservations for an order
   */
  async getOrderReservations(orderId: string) {
    return this.prisma.inventoryReservation.findMany({
      where: { orderId },
      include: {
        inventory_lots: {
          select: {
            id: true,
            lotNo: true,
            type: true,
            productForm: true,
            originId: true,
            roastLevel: true,
            availableWeightKg: true,
            reservedWeightKg: true,
            packageCount: true,
            coffee_origins: { select: { name: true } },
            package_sizes: { select: { name: true, weightKg: true } },
            packing_materials: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  SALES KPI METRICS DASHBOARD
  // ═══════════════════════════════════════════════════════════

  async getStats() {
    const [totalOrders, statusGroup, revenueAgg, finishedGoods] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: { status: { notIn: [OrderStatus.CANCELLED, OrderStatus.REJECTED] } },
      }),
      this.prisma.inventoryLot.aggregate({
        _sum: { availableWeightKg: true, packageCount: true },
        where: { type: 'PACKED', isActive: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const g of statusGroup) {
      statusCounts[g.status] = g._count.id;
    }

    return {
      totalOrders,
      totalRevenueETB: revenueAgg._sum.totalAmount || 0,
      statusCounts,
      pendingApprovalCount: statusCounts[OrderStatus.PENDING_APPROVAL] || 0,
      approvedCount: statusCounts[OrderStatus.APPROVED] || 0,
      confirmedCount: statusCounts[OrderStatus.CONFIRMED] || 0,
      deliveredCount: statusCounts[OrderStatus.DELIVERED] || 0,
      finishedGoodsAvailableKg: finishedGoods._sum.availableWeightKg || 0,
      finishedGoodsAvailablePackages: finishedGoods._sum.packageCount || 0,
    };
  }

  private async notifyManagers(type: any, message: string, entityType: string, entityId: string) {
    const managers = await this.prisma.user.findMany({
      where: {
        role: { in: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER] },
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    if (managers.length > 0) {
      await this.prisma.notification.createMany({
        data: managers.map((m) => ({
          userId: m.id,
          type: NotificationType.ORDER,
          title: 'Sales Order Alert',
          message,
          entityType,
          entityId,
        })),
      }).catch(() => {});
    }
  }
}
