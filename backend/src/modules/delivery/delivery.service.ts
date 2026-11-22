import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class DeliveryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.deliveryRecord.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          orders: { select: { orderNo: true, customers: { select: { name: true } } } },
          users_delivery_records_driverIdTousers: { select: { name: true } },
        },
      }),
      this.prisma.deliveryRecord.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const d = await this.prisma.deliveryRecord.findUnique({
      where: { id },
      include: {
        orders: { include: { customers: true } },
        users_delivery_records_driverIdTousers: { select: { name: true, phone: true } },
      },
    });
    if (!d) throw new NotFoundException('Delivery not found');
    return d;
  }

  async create(data: any, _createdById?: string) {
    const count = await this.prisma.deliveryRecord.count();
    const deliveryNo = `DEL-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.deliveryRecord.create({
      data: { deliveryNo, ...data },
      include: {
        orders: { select: { orderNo: true } },
        users_delivery_records_driverIdTousers: { select: { name: true } },
      },
    });
  }

  async dispatch(id: string) {
    const d = await this.prisma.deliveryRecord.findUnique({ where: { id } });
    if (!d) throw new NotFoundException('Delivery not found');
    return this.prisma.deliveryRecord.update({
      where: { id },
      data: { status: 'OUT_FOR_DELIVERY', pickedUpAt: new Date() },
    });
  }

  async complete(id: string, notes?: string) {
    const d = await this.prisma.deliveryRecord.findUnique({ where: { id } });
    if (!d) throw new NotFoundException('Delivery not found');

    return this.prisma.$transaction(async (tx) => {
      // Consume reserved inventory
      await this.consumeReservedInventory(d.orderId, tx);

      // Update delivery status
      const delivery = await tx.deliveryRecord.update({
        where: { id },
        data: { status: 'DELIVERED', deliveredAt: new Date(), ...(notes && { notes }) },
      });
      
      // Update the linked order status
      await tx.order.update({
        where: { id: d.orderId },
        data: { status: 'DELIVERED' },
      });

      // Establish Customer Receivable (Customer Obligation) upon verified delivery
      const order = await tx.order.findUnique({
        where: { id: d.orderId },
        include: { customers: true },
      });
      if (order) {
        const existingRec = await tx.customerReceivable.findUnique({
          where: { orderId: order.id },
        });
        if (!existingRec) {
          const count = await tx.customerReceivable.count();
          const invoiceNo = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
          const termsDays = order.customers?.paymentTermsDays || 30;
          const dueDate = new Date(Date.now() + termsDays * 86400000);
          await tx.customerReceivable.create({
            data: {
              invoiceNo,
              orderId: order.id,
              customerId: order.customerId,
              totalAmount: order.totalAmount,
              paidAmount: 0,
              balance: order.totalAmount,
              status: 'UNPAID',
              dueDate,
            },
          });
        }
      }
      
      return delivery;
    }, { maxWait: 15000, timeout: 30000 });
  }

  /**
   * Consume reserved inventory when delivery is completed
   * FIXED: Use correct schema fields (type, quantity, balanceAfter)
   * FIXED: Deduct physical inventory (totalWeightKg, availableWeightKg, reservedWeightKg)
   */
  private async consumeReservedInventory(orderId: string, tx: any) {
    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
      include: {
        inventory_lots: true,
      },
    });

    for (const reservation of reservations) {
      // Lock the inventory lot for update
      const lot = await tx.inventoryLot.findUnique({
        where: { id: reservation.lotId },
      });

      if (!lot) {
        throw new Error(`Inventory lot ${reservation.lotId} not found`);
      }

      // Calculate new balances
      const newTotalWeight = lot.totalWeightKg - reservation.quantityKg;
      const newReservedWeight = lot.reservedWeightKg - reservation.quantityKg;

      // Validate inventory sufficiency
      if (newTotalWeight < 0) {
        throw new Error(
          `Insufficient inventory in lot ${lot.lotNo}. Required: ${reservation.quantityKg}kg, Available: ${lot.totalWeightKg}kg`,
        );
      }

      if (newReservedWeight < 0) {
        throw new Error(
          `Insufficient reserved inventory in lot ${lot.lotNo}. Required: ${reservation.quantityKg}kg, Reserved: ${lot.reservedWeightKg}kg`,
        );
      }

      // Deduct physical inventory
      // Invariant: totalWeightKg = availableWeightKg + reservedWeightKg
      // When consuming reservation: total↓, reserved↓, available unchanged
      await tx.inventoryLot.update({
        where: { id: reservation.lotId },
        data: {
          totalWeightKg: newTotalWeight,
          reservedWeightKg: newReservedWeight,
          // availableWeightKg does NOT change - we're consuming reserved, not available
        },
      });

      // Create OUT ledger entry with correct field names
      await tx.inventoryLedger.create({
        data: {
          lotId: reservation.lotId,
          type: 'OUT', // FIXED: Correct field name
          quantity: reservation.quantityKg, // FIXED: Correct field name
          balanceAfter: newTotalWeight, // FIXED: Must calculate balance
          reference: `Order Delivery - ${orderId}`,
          notes: `Consumed reserved inventory for order`,
        },
      });

      // Mark reservation as consumed
      await tx.inventoryReservation.update({
        where: { id: reservation.id },
        data: { status: 'CONSUMED' },
      });
    }
  }

  async getStats() {
    const [total, pending, outForDelivery, delivered] = await Promise.all([
      this.prisma.deliveryRecord.count(),
      this.prisma.deliveryRecord.count({ where: { status: 'ASSIGNED' } }),
      this.prisma.deliveryRecord.count({ where: { status: 'OUT_FOR_DELIVERY' } }),
      this.prisma.deliveryRecord.count({ where: { status: 'DELIVERED' } }),
    ]);
    return { total, pending, outForDelivery, delivered };
  }
}
