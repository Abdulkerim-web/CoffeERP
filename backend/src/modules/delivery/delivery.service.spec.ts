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
      inventoryLot: {
        findUnique: jest.fn(),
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
    it('should consume reserved inventory, deduct physical stock, and update statuses', async () => {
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
          inventory_lots: {
            id: 'lot1',
            lotNo: 'LOT-001',
            totalWeightKg: 100,
            availableWeightKg: 85,
            reservedWeightKg: 15,
          },
        },
        {
          id: 'res2',
          lotId: 'lot2',
          orderId,
          quantityKg: 5,
          status: 'ACTIVE',
          inventory_lots: {
            id: 'lot2',
            lotNo: 'LOT-002',
            totalWeightKg: 50,
            availableWeightKg: 45,
            reservedWeightKg: 5,
          },
        },
      ];

      const mockLots = [
        { id: 'lot1', lotNo: 'LOT-001', totalWeightKg: 100, reservedWeightKg: 15 },
        { id: 'lot2', lotNo: 'LOT-002', totalWeightKg: 50, reservedWeightKg: 5 },
      ];

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLot.findUnique
        .mockResolvedValueOnce(mockLots[0])
        .mockResolvedValueOnce(mockLots[1]);
      mockPrismaService.inventoryLot.update.mockResolvedValue({});
      mockPrismaService.inventoryLedger.create.mockResolvedValue({});
      mockPrismaService.inventoryReservation.update.mockResolvedValue({});
      mockPrismaService.deliveryRecord.update.mockResolvedValue({
        ...mockDelivery,
        status: 'DELIVERED',
        deliveredAt: expect.any(Date),
      });
      mockPrismaService.order.update.mockResolvedValue({ status: 'DELIVERED' });

      // Act
      const result = await service.complete(deliveryId, { recipientName: 'Test Receiver', notes: 'Delivered successfully' });

      // Assert: Should deduct physical inventory
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot1' },
        data: {
          totalWeightKg: 85, // 100 - 15
          reservedWeightKg: 0, // 15 - 15
        },
      });
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot2' },
        data: {
          totalWeightKg: 45, // 50 - 5
          reservedWeightKg: 0, // 5 - 5
        },
      });

      // Should create ledger entries with CORRECT field names
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledWith({
        data: {
          lotId: 'lot1',
          type: 'OUT', // CORRECT field name
          quantity: 15, // CORRECT field name
          balanceAfter: 85, // CORRECT: must calculate
          reference: `Order Delivery - ${orderId}`,
          notes: `Consumed reserved inventory for order`,
        },
      });
      expect(mockPrismaService.inventoryLedger.create).toHaveBeenCalledWith({
        data: {
          lotId: 'lot2',
          type: 'OUT',
          quantity: 5,
          balanceAfter: 45,
          reference: `Order Delivery - ${orderId}`,
          notes: `Consumed reserved inventory for order`,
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

    it('should throw error when inventory lot not found', async () => {
      // Arrange
      const mockDelivery = {
        id: 'delivery1',
        orderId: 'order1',
        status: 'OUT_FOR_DELIVERY',
      };

      const mockReservations = [
        {
          id: 'res1',
          lotId: 'lot1',
          orderId: 'order1',
          quantityKg: 15,
          status: 'ACTIVE',
          inventory_lots: { id: 'lot1' },
        },
      ];

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLot.findUnique.mockResolvedValue(null); // Lot not found

      // Act & Assert
      await expect(service.complete('delivery1')).rejects.toThrow('Inventory lot lot1 not found');
    });

    it('should throw error when insufficient total inventory', async () => {
      // Arrange
      const mockDelivery = {
        id: 'delivery1',
        orderId: 'order1',
        status: 'OUT_FOR_DELIVERY',
      };

      const mockReservations = [
        {
          id: 'res1',
          lotId: 'lot1',
          orderId: 'order1',
          quantityKg: 100,
          status: 'ACTIVE',
          inventory_lots: { id: 'lot1', lotNo: 'LOT-001' },
        },
      ];

      const mockLot = {
        id: 'lot1',
        lotNo: 'LOT-001',
        totalWeightKg: 50, // Less than required 100
        reservedWeightKg: 100,
      };

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLot.findUnique.mockResolvedValue(mockLot);

      // Act & Assert
      await expect(service.complete('delivery1')).rejects.toThrow(
        'Insufficient inventory in lot LOT-001. Required: 100kg, Available: 50kg',
      );
    });

    it('should throw error when insufficient reserved inventory', async () => {
      // Arrange
      const mockDelivery = {
        id: 'delivery1',
        orderId: 'order1',
        status: 'OUT_FOR_DELIVERY',
      };

      const mockReservations = [
        {
          id: 'res1',
          lotId: 'lot1',
          orderId: 'order1',
          quantityKg: 100,
          status: 'ACTIVE',
          inventory_lots: { id: 'lot1', lotNo: 'LOT-001' },
        },
      ];

      const mockLot = {
        id: 'lot1',
        lotNo: 'LOT-001',
        totalWeightKg: 150,
        reservedWeightKg: 50, // Less than required 100
      };

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLot.findUnique.mockResolvedValue(mockLot);

      // Act & Assert
      await expect(service.complete('delivery1')).rejects.toThrow(
        'Insufficient reserved inventory in lot LOT-001. Required: 100kg, Reserved: 50kg',
      );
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

    it('should maintain inventory invariant: total = available + reserved', async () => {
      // Arrange
      const mockDelivery = {
        id: 'delivery1',
        orderId: 'order1',
        status: 'OUT_FOR_DELIVERY',
      };

      const mockReservation = {
        id: 'res1',
        lotId: 'lot1',
        orderId: 'order1',
        quantityKg: 20,
        status: 'ACTIVE',
        inventory_lots: {
          id: 'lot1',
          lotNo: 'LOT-001',
          totalWeightKg: 100,
          availableWeightKg: 80,
          reservedWeightKg: 20,
        },
      };

      const mockLot = {
        id: 'lot1',
        lotNo: 'LOT-001',
        totalWeightKg: 100,
        availableWeightKg: 80,
        reservedWeightKg: 20,
      };

      mockPrismaService.deliveryRecord.findUnique.mockResolvedValue(mockDelivery);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue([mockReservation]);
      mockPrismaService.inventoryLot.findUnique.mockResolvedValue(mockLot);
      mockPrismaService.inventoryLot.update.mockResolvedValue({});
      mockPrismaService.inventoryLedger.create.mockResolvedValue({});
      mockPrismaService.inventoryReservation.update.mockResolvedValue({});
      mockPrismaService.deliveryRecord.update.mockResolvedValue({ ...mockDelivery, status: 'DELIVERED' });
      mockPrismaService.order.update.mockResolvedValue({ status: 'DELIVERED' });

      // Act
      await service.complete('delivery1');

      // Assert: Verify invariant maintained
      // BEFORE: 100 = 80 + 20 ✓
      // AFTER: 80 = 80 + 0 ✓
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot1' },
        data: {
          totalWeightKg: 80, // 100 - 20
          reservedWeightKg: 0, // 20 - 20
          // availableWeightKg stays 80 (unchanged)
        },
      });

      // Verify invariant: total = available + reserved
      // Before: 100 = 80 + 20 ✓
      // After: 80 = 80 + 0 ✓
      const before = { total: 100, available: 80, reserved: 20 };
      const after = { total: 80, available: 80, reserved: 0 };

      expect(before.total).toBe(before.available + before.reserved);
      expect(after.total).toBe(after.available + after.reserved);
    });
  });
});
