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
      
      return delivery;
    });
  }

  /**
   * Consume reserved inventory when delivery is completed
   */
  private async consumeReservedInventory(orderId: string, tx: any) {
    const reservations = await tx.inventoryReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
    });

    for (const reservation of reservations) {
      // Create OUT ledger entry for consumption
      await tx.inventoryLedger.create({
        data: {
          lotId: reservation.lotId,
          transactionType: 'OUT',
          quantityKg: reservation.quantityKg,
          reference: `Order Delivery - ${orderId}`,
          performedById: null, // System operation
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
