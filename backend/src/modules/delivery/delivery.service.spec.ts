import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('DeliveryService - Inventory Consumption', () => {
  let service: DeliveryService;
  let mockPrismaService: any;

  beforeEach(async () => {
    // Create mock Prisma service
    mockPrismaService = {
      deliveryRecord: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      order: {
        update: jest.fn(),
      },
      inventoryReservation: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      inventoryLedger: {
        create: jest.fn(),
      },
      $transaction: jest.fn((callback) => {
        return callback(mockPrismaService);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveryService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DeliveryService>(DeliveryService);
  });

  describe('complete()', () => {
    it('should consume reserved inventory and update statuses', async () => {
      // Arrange
      const deliveryId = 'delivery1';
      const orderId = 'order1';

      const mockDelivery = {
        id: deliveryId,
        orderId,
        status: 'OUT_FOR_DELIVERY',
        deliveryNo: 'DEL-2026-001',
      };

      const mockReservations = [
        {
          id: 'res1',
          lotId: 'lot1',
          orderId,
          quantityKg: 15,
          status: 'ACTIVE',
        },
        {
          id: 'res2',
          lotId: 'lot2',
          orderId,
          quantityKg: 5,
          status: 'ACTIVE',
        },
      ];

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLedger.create.mockResolvedValue({});
      mockPrismaService.inventoryReservation.update.mockResolvedValue({});
      mockPrismaService.deliveryRecord.update.mockResolvedValue({
        ...mockDelivery,
        status: 'DELIVERED',
        deliveredAt: expect.any(Date),
      });
      mockPrismaService.order.update.mockResolvedValue({ status: 'DELIVERED' });

      // Act
      const result = await service.complete(deliveryId, 'Delivered successfully');

      // Assert: Should create ledger entries for each reservation
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledWith({
        data: {
          lotId: 'lot1',
          transactionType: 'OUT',
          quantityKg: 15,
          reference: `Order Delivery - ${orderId}`,
          performedById: null,
        },
      });
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledWith({
        data: {
          lotId: 'lot2',
          transactionType: 'OUT',
          quantityKg: 5,
          reference: `Order Delivery - ${orderId}`,
          performedById: null,
        },
      });

      // Should mark reservations as consumed
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res1' },
        data: { status: 'CONSUMED' },
      });
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res2' },
        data: { status: 'CONSUMED' },
      });

      // Should update delivery and order statuses
      expect(mockPrismaService.deliveryRecord.update).toHaveBeenCalledWith({
        where: { id: deliveryId },
        data: { status: 'DELIVERED', deliveredAt: expect.any(Date), notes: 'Delivered successfully' },
      });
      expect(mockPrismaService.order.update).toHaveBeenCalledWith({
        where: { id: orderId },
        data: { status: 'DELIVERED' },
      });

      expect(result.status).toBe('DELIVERED');
    });

    it('should throw NotFoundException when delivery not found', async () => {
      // Arrange
      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.complete('invalid-id')).rejects.toThrow(NotFoundException);
      await expect(service.complete('invalid-id')).rejects.toThrow('Delivery not found');
    });

    it('should handle delivery with no active reservations', async () => {
      // Arrange
      const mockDelivery = {
        id: 'delivery1',
        orderId: 'order1',
        status: 'OUT_FOR_DELIVERY',
      };

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue([]); // No reservations
      mockPrismaService.deliveryRecord.update.mockResolvedValue({
        ...mockDelivery,
        status: 'DELIVERED',
      });
      mockPrismaService.order.update.mockResolvedValue({ status: 'DELIVERED' });

      // Act
      await service.complete('delivery1');

      // Assert: Should not create ledger entries
      expect(mockPrismaService.inventoryLedger.create).not.toHaveBeenCalled();
      expect(mockPrismaService.inventoryReservation.update).not.toHaveBeenCalled();

      // But should still update statuses
      expect(mockPrismaService.deliveryRecord.update).toHaveBeenCalled();
      expect(mockPrismaService.order.update).toHaveBeenCalled();
    });
  });
});
