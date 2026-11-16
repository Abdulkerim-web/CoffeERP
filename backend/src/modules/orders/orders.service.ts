import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { OrderStatus, UserRole } from '@prisma/client';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateOrderDto, createdById: string) {
    const count = await this.prisma.order.count();
    const orderNo = `ORD-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const lineItemsData = Array.isArray(dto.lineItems) && dto.lineItems.length ? dto.lineItems.map(item => ({
      originId: item.originId,
      roastLevel: item.roastLevel,
      packageSizeId: item.packageSizeId,
      quantity: item.quantity,
      weightKg: item.weightKg,
      unitPrice: item.unitPrice,
      lineTotal: item.quantity * item.weightKg * item.unitPrice,
    })) : [];

    const subtotal = lineItemsData.reduce((sum, l) => sum + l.lineTotal, 0);
    const taxAmount = subtotal * 0.15;
    const totalAmount = subtotal + taxAmount;

    return this.prisma.order.create({
      data: {
        orderNo, createdById,
        customerId: dto.customerId,
        branchId: dto.branchId,
        deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : undefined,
        deliveryAddress: dto.deliveryAddress,
        notes: dto.notes,
        subtotal, taxAmount, totalAmount,
        order_line_items: { create: lineItemsData },
      },
      include: {
        customers: { select: { name: true, customerId: true } },
        order_line_items: { include: { coffee_origins: { select: { name: true } }, package_sizes: true } },
        users_orders_createdByIdTousers: { select: { name: true } },
      },
    });
  }

  async findAll(query: PaginationDto, userId: string, userRole: UserRole) {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;

    // Sales reps see only their customers' orders
    let where: any = {};
    if (userRole === UserRole.SALES_REP) {
      const myCustomers = await this.prisma.customerSalesRep.findMany({
        where: { userId, isActive: true }, select: { customerId: true },
      });
      where.customerId = { in: myCustomers.map(c => c.customerId) };
    }
    if (search) {
      where.orderNo = { contains: search, mode: 'insensitive' };
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customers: { select: { name: true, customerId: true } },
          users_orders_createdByIdTousers: { select: { name: true } },
          _count: { select: { order_line_items: true } },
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
        order_line_items: { include: { coffee_origins: true, package_sizes: true } },
        users_orders_createdByIdTousers: { select: { name: true } },
        users_orders_confirmedByIdTousers: { select: { name: true } },
        delivery_records: true,
        customer_receivables: true,
      },
    });
    if (!order) throw new NotFoundException(`Order '${id}' not found.`);
    return order;
  }

  async checkFeasibility(id: string) {
    const order = await this.findOne(id);
    const checks = await Promise.all(
      (order.order_line_items || []).map(async (item: any) => {
        // FIXED: Check PACKED inventory (same as reservation)
        // Previously checked ROASTED which was inconsistent
        const lots = await this.prisma.inventoryLot.findMany({
          where: { 
            originId: item.originId, 
            roastLevel: item.roastLevel, 
            isActive: true, 
            type: 'PACKED'  // FIXED: Must match reservation type
          },
        });
        const available = lots.reduce((s, l) => s + l.availableWeightKg, 0);
        return { 
          origin: item.originId, 
          roastLevel: item.roastLevel, 
          required: item.weightKg, 
          available, 
          feasible: available >= item.weightKg 
        };
      }),
    );
    return { orderId: id, orderNo: order.orderNo, checks, allFeasible: checks.every((c: any) => c.feasible) };
  }

  async updateStatus(id: string, status: OrderStatus, confirmedById?: string, reason?: string) {
    const order = await this.findOne(id);
    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      DRAFT: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      CONFIRMED: [OrderStatus.IN_PRODUCTION, OrderStatus.CANCELLED],
      IN_PRODUCTION: [OrderStatus.PACKED],
      PACKED: [OrderStatus.OUT_FOR_DELIVERY],
      OUT_FOR_DELIVERY: [OrderStatus.DELIVERED],
      DELIVERED: [OrderStatus.PAID],
      CANCELLED: [],
      PAID: [],
    };

    if (!validTransitions[order.status].includes(status)) {
      throw new BadRequestException(`Cannot transition from ${order.status} to ${status}.`);
    }

    return this.prisma.$transaction(async (tx) => {
      // Handle inventory reservation based on status transition
      if (status === OrderStatus.CONFIRMED && order.status === OrderStatus.DRAFT) {
        // Reserve inventory when order is confirmed
        await this.reserveInventoryForOrder(order, tx);
      } else if (status === OrderStatus.CANCELLED) {
        // Release reservations when order is cancelled
        await this.releaseInventoryReservations(id, tx);
      }

      return tx.order.update({
        where: { id },
        data: {
          status,
          ...(status === OrderStatus.CONFIRMED && confirmedById && { confirmedById, confirmedAt: new Date() }),
          ...(status === OrderStatus.CANCELLED && reason && { cancellationReason: reason, cancelledAt: new Date() }),
        },
      });
    });
  }

  /**
   * Reserve inventory for an order using FIFO allocation
   * FIXED: Now properly maintains inventory invariant:
   *   totalWeightKg = availableWeightKg + reservedWeightKg
   */
  private async reserveInventoryForOrder(order: any, tx: any) {
    for (const lineItem of order.order_line_items) {
      const requiredKg = lineItem.weightKg;
      
      // Find available lots using FIFO (oldest first)
      // Note: Currently reserves PACKED inventory - this will be made product-aware
      const lots = await tx.inventoryLot.findMany({
        where: {
          originId: lineItem.originId,
          roastLevel: lineItem.roastLevel,
          type: 'PACKED', // Reserve finished goods for delivery
          isActive: true,
          availableWeightKg: { gt: 0 },
        },
        orderBy: { createdAt: 'asc' }, // FIFO
      });

      let remaining = requiredKg;
      const reservations: any[] = [];

      for (const lot of lots) {
        if (remaining <= 0) break;

        const reserveQty = Math.min(lot.availableWeightKg, remaining);
        
        // Create reservation record
        reservations.push({
          lotId: lot.id,
          orderId: order.id,
          quantityKg: reserveQty,
          status: 'ACTIVE',
        });

        // FIXED: Update both availableWeightKg AND reservedWeightKg
        // This maintains the invariant: total = available + reserved
        await tx.inventoryLot.update({
          where: { id: lot.id },
          data: { 
            availableWeightKg: { decrement: reserveQty },
            reservedWeightKg: { increment: reserveQty },  // ADDED: Track reserved
          },
        });

        remaining -= reserveQty;
      }

      if (remaining > 0) {
        throw new BadRequestException(
          `Insufficient inventory for ${lineItem.coffee_origins?.name || 'item'} (${lineItem.roastLevel}). ` +
          `Need ${requiredKg}kg, only ${requiredKg - remaining}kg available.`
        );
      }

      // Bulk create reservations
      if (reservations.length > 0) {
        await tx.inventoryReservation.createMany({ data: reservations });
      }
    }
  }

  /**
   * Release inventory reservations (when order is cancelled)
   * FIXED: Now properly maintains inventory invariant by restoring both fields
   */
  private async releaseInventoryReservations(orderId: string, tx: any) {
    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
    });

    for (const reservation of reservations) {
      // FIXED: Restore both availableWeightKg AND reservedWeightKg
      // This maintains the invariant: total = available + reserved
      await tx.inventoryLot.update({
        where: { id: reservation.lotId },
        data: { 
          availableWeightKg: { increment: reservation.quantityKg },
          reservedWeightKg: { decrement: reservation.quantityKg },  // ADDED: Release reserved
        },
      });

      // Mark reservation as released
      await tx.inventoryReservation.update({
        where: { id: reservation.id },
        data: { status: 'RELEASED' },
      });
    }
  }

  /**
   * Get inventory reservations for an order
   */
  async getOrderReservations(orderId: string) {
    return this.prisma.inventoryReservation.findMany({
      where: { orderId },
      include: {
        inventory_lots: {
          select: {
            lotNo: true,
            type: true,
            originId: true,
            roastLevel: true,
            availableWeightKg: true,
            coffee_origins: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
