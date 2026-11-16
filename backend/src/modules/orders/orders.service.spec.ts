import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';

describe('OrdersService - Inventory Reservation', () => {
  let service: OrdersService;
  let mockPrismaService: any;

  beforeEach(async () => {
    // Create mock Prisma service
    mockPrismaService = {
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      inventoryLot: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      inventoryReservation: {
        createMany: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((callback) => {
        return callback(mockPrismaService);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  describe('updateStatus() - Order Confirmation with Inventory Reservation', () => {
    it('should reserve inventory using FIFO when order is confirmed', async () => {
      // Arrange
      const orderId = 'order1';
      const mockOrder = {
        id: orderId,
        orderNo: 'ORD-2026-001',
        status: OrderStatus.DRAFT,
        order_line_items: [
          {
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            weightKg: 20, // Need 20kg
            coffee_origins: { name: 'Ethiopian' },
          },
        ],
      };

      const mockLots = [
        {
          id: 'lot1',
          lotNo: 'LOT-001',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          type: 'PACKED',
          availableWeightKg: 15, // First lot: 15kg
          createdAt: new Date('2026-01-01'), // Oldest
        },
        {
          id: 'lot2',
          lotNo: 'LOT-002',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          type: 'PACKED',
          availableWeightKg: 10, // Second lot: 10kg
          createdAt: new Date('2026-01-10'), // Newer
        },
      ];

      mockPrismaService.order.findUnique.mockResolvedValue(mockOrder);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
      mockPrismaService.inventoryLot.update.mockResolvedValue({});
      mockPrismaService.inventoryReservation.createMany.mockResolvedValue({ count: 2 });
      mockPrismaService.order.update.mockResolvedValue({ ...mockOrder, status: OrderStatus.CONFIRMED });

      // Act
      await service.updateStatus(orderId, OrderStatus.CONFIRMED, 'user1');

      // Assert: Should reserve from both lots using FIFO
      expect(mockPrismaService.inventoryLot.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            type: 'PACKED',
          }),
          orderBy: { createdAt: 'asc' }, // FIFO
        })
      );

      // Should reduce available inventory
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot1' },
        data: { 
          availableWeightKg: { decrement: 15 },
          reservedWeightKg: { increment: 15 },  // FIXED: Now tracks reserved
        },
      });
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot2' },
        data: { 
          availableWeightKg: { decrement: 5 },
          reservedWeightKg: { increment: 5 },  // FIXED: Now tracks reserved
        },
      });

      // Should create reservations
      expect(mockPrismaService.inventoryReservation.createMany).toHaveBeenCalledWith({
        data: [
          { lotId: 'lot1', orderId: 'order1', quantityKg: 15, status: 'ACTIVE' },
          { lotId: 'lot2', orderId: 'order1', quantityKg: 5, status: 'ACTIVE' },
        ],
      });
    });

    it('should reject confirmation when insufficient inventory', async () => {
      // Arrange
      const mockOrder = {
        id: 'order1',
        orderNo: 'ORD-2026-001',
        status: OrderStatus.DRAFT,
        order_line_items: [
          {
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            weightKg: 50, // Need 50kg
            coffee_origins: { name: 'Ethiopian' },
          },
        ],
      };

      const mockLots = [
        {
          id: 'lot1',
          availableWeightKg: 20, // Only 20kg available
          createdAt: new Date('2026-01-01'),
        },
      ];

      mockPrismaService.order.findUnique.mockResolvedValue(mockOrder);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      // Act & Assert
      await expect(
        service.updateStatus('order1', OrderStatus.CONFIRMED, 'user1')
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateStatus('order1', OrderStatus.CONFIRMED, 'user1')
      ).rejects.toThrow('Insufficient inventory');
    });

    it('should release reservations when order is cancelled', async () => {
      // Arrange
      const mockOrder = {
        id: 'order1',
        orderNo: 'ORD-2026-001',
        status: OrderStatus.CONFIRMED,
        order_line_items: [],
      };

      const mockReservations = [
        { id: 'res1', lotId: 'lot1', orderId: 'order1', quantityKg: 15, status: 'ACTIVE' },
        { id: 'res2', lotId: 'lot2', orderId: 'order1', quantityKg: 5, status: 'ACTIVE' },
      ];

      mockPrismaService.order.findUnique.mockResolvedValue(mockOrder);
      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);
      mockPrismaService.inventoryLot.update.mockResolvedValue({});
      mockPrismaService.inventoryReservation.update.mockResolvedValue({});
      mockPrismaService.order.update.mockResolvedValue({ ...mockOrder, status: OrderStatus.CANCELLED });

      // Act
      await service.updateStatus('order1', OrderStatus.CANCELLED, undefined, 'Customer request');

      // Assert: Should restore inventory
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot1' },
        data: { 
          availableWeightKg: { increment: 15 },
          reservedWeightKg: { decrement: 15 },  // FIXED: Now releases reserved
        },
      });
      expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith({
        where: { id: 'lot2' },
        data: { 
          availableWeightKg: { increment: 5 },
          reservedWeightKg: { decrement: 5 },  // FIXED: Now releases reserved
        },
      });

      // Should mark reservations as released
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res1' },
        data: { status: 'RELEASED' },
      });
      expect(mockPrismaService.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res2' },
        data: { status: 'RELEASED' },
      });
    });

    it('should handle multiple line items with different origins and roast levels', async () => {
      // Arrange
      const mockOrder = {
        id: 'order1',
        orderNo: 'ORD-2026-001',
        status: OrderStatus.DRAFT,
        order_line_items: [
          {
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            weightKg: 10,
            coffee_origins: { name: 'Ethiopian' },
          },
          {
            originId: 'origin2',
            roastLevel: 'DARK',
            weightKg: 15,
            coffee_origins: { name: 'Colombian' },
          },
        ],
      };

      mockPrismaService.order.findUnique.mockResolvedValue(mockOrder);
      
      // Mock findMany to return different lots based on origin/roastLevel
      mockPrismaService.inventoryLot.findMany
        .mockResolvedValueOnce([
          { id: 'lot1', availableWeightKg: 10, createdAt: new Date('2026-01-01') },
        ])
        .mockResolvedValueOnce([
          { id: 'lot2', availableWeightKg: 15, createdAt: new Date('2026-01-05') },
        ]);

      mockPrismaService.inventoryLot.update.mockResolvedValue({});
      mockPrismaService.inventoryReservation.createMany.mockResolvedValue({ count: 2 });
      mockPrismaService.order.update.mockResolvedValue({ ...mockOrder, status: OrderStatus.CONFIRMED });

      // Act
      await service.updateStatus('order1', OrderStatus.CONFIRMED, 'user1');

      // Assert: Should query for each line item separately
      expect(mockPrismaService.inventoryLot.findMany).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.inventoryReservation.createMany).toHaveBeenCalledTimes(2);
    });
  });

  describe('getOrderReservations()', () => {
    it('should return all reservations for an order', async () => {
      // Arrange
      const mockReservations = [
        {
          id: 'res1',
          orderId: 'order1',
          lotId: 'lot1',
          quantityKg: 15,
          status: 'ACTIVE',
          inventory_lots: {
            lotNo: 'LOT-001',
            type: 'PACKED',
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            availableWeightKg: 0,
            coffee_origins: { name: 'Ethiopian' },
          },
        },
      ];

      mockPrismaService.inventoryReservation.findMany.mockResolvedValue(mockReservations);

      // Act
      const result = await service.getOrderReservations('order1');

      // Assert
      expect(result).toEqual(mockReservations);
      expect(mockPrismaService.inventoryReservation.findMany).toHaveBeenCalledWith({
        where: { orderId: 'order1' },
        include: expect.any(Object),
        orderBy: { createdAt: 'asc' },
      });
    });
  });
});
