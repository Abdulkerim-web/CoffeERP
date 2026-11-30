import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { SKIP_CUSTOMER_BLOCK_KEY } from '../../common/decorators/skip-customer-block.decorator';
import { BlockCustomerGuard } from '../../common/guards/block-customer.guard';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PortalService } from '../portal/portal.service';
import { FulfillmentService } from '../fulfillment/fulfillment.service';
import { DeliveryService } from '../delivery/delivery.service';

describe('Customer Notifications & Order Lifecycle Isolation', () => {
  it('exempts NotificationsController from BlockCustomerGuard via @SkipCustomerBlock()', async () => {
    const reflector = new Reflector();
    const skip = reflector.getAllAndOverride<boolean>(SKIP_CUSTOMER_BLOCK_KEY, [
      NotificationsController.prototype.findMine,
      NotificationsController,
    ]);
    expect(skip).toBe(true);

    const guard = new BlockCustomerGuard(reflector);
    const allowedCtx: any = {
      getHandler: () => NotificationsController.prototype.findMine,
      getClass: () => NotificationsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'cust-u-1', role: 'CUSTOMER' }, headers: {} }),
      }),
    };
    await expect(guard.canActivate(allowedCtx)).resolves.toBe(true);

    // Non-skipped internal controller remains blocked for CUSTOMER
    class InternalController {
      getInternal() {}
    }
    const blockedCtx: any = {
      getHandler: () => InternalController.prototype.getInternal,
      getClass: () => InternalController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'cust-u-1', role: 'CUSTOMER' }, headers: {} }),
      }),
    };
    await expect(guard.canActivate(blockedCtx)).rejects.toThrow(ForbiddenException);
  });

  it('resolves strictly to active CUSTOMER portal users of the target customerId and never leaks or duplicates on retry', async () => {
    const dbNotifs: any[] = [];
    const dbUsers = [
      {
        id: 'custA-user-1',
        role: UserRole.CUSTOMER,
        status: 'ACTIVE',
        portal_customer_id: 'cust-A',
        portal_customer: { isActive: true, portalIsActive: true },
      },
      {
        id: 'custA-inactive-user',
        role: UserRole.CUSTOMER,
        status: 'INACTIVE',
        portal_customer_id: 'cust-A',
        portal_customer: { isActive: true, portalIsActive: true },
      },
      {
        id: 'custB-user-1',
        role: UserRole.CUSTOMER,
        status: 'ACTIVE',
        portal_customer_id: 'cust-B',
        portal_customer: { isActive: true, portalIsActive: true },
      },
    ];

    const prismaMock: any = {
      user: {
        findMany: jest.fn(async ({ where }: any) =>
          dbUsers.filter(
            (u) =>
              u.portal_customer_id === where.portal_customer_id &&
              u.role === where.role &&
              u.status === where.status,
          ),
        ),
      },
      notification: {
        findFirst: jest.fn(async ({ where }: any) =>
          dbNotifs.find((n) => n.userId === where.userId && n.dedupeKey === where.dedupeKey) || null,
        ),
        create: jest.fn(async ({ data }: any) => {
          const row = { id: `n-${dbNotifs.length + 1}`, isRead: false, createdAt: new Date(), ...data };
          dbNotifs.push(row);
          return row;
        }),
        findMany: jest.fn(async ({ where }: any) => dbNotifs.filter((n) => n.userId === where.userId)),
        count: jest.fn(async ({ where }: any) =>
          dbNotifs.filter((n) => n.userId === where.userId && (where.isRead === undefined || n.isRead === where.isRead)).length,
        ),
        updateMany: jest.fn(async ({ where, data }: any) => {
          let count = 0;
          for (const n of dbNotifs) {
            if (n.id === where.id && n.userId === where.userId) {
              Object.assign(n, data);
              count++;
            }
          }
          return { count };
        }),
      },
    };

    const svc = new NotificationsService(prismaMock);

    // 1. Send POD delivery notification to cust-A
    const created1 = await svc.notifyCustomerByCustomerId({
      customerId: 'cust-A',
      type: 'DELIVERY',
      priority: 'HIGH',
      actionRequired: true,
      category: 'DELIVERY',
      dedupeKey: 'cust-order-delivered-ord-1',
      title: 'Order Delivered — ORD-2026-0001 (POD Confirmed)',
      message: 'Delivered to Bole Cafe',
      entityType: 'Order',
      entityId: 'ord-1',
    });
    expect(created1).toBe(1);
    expect(dbNotifs).toHaveLength(1);
    expect(dbNotifs[0].userId).toBe('custA-user-1');

    // 2. Mark as read by Customer A, then retry same event -> MUST NOT duplicate
    await svc.markRead(dbNotifs[0].id, 'custA-user-1');
    expect(dbNotifs[0].isRead).toBe(true);

    const createdRetry = await svc.notifyCustomerByCustomerId({
      customerId: 'cust-A',
      type: 'DELIVERY',
      dedupeKey: 'cust-order-delivered-ord-1',
      title: 'Order Delivered — ORD-2026-0001 (POD Confirmed)',
      message: 'Delivered to Bole Cafe',
      entityType: 'Order',
      entityId: 'ord-1',
    });
    expect(createdRetry).toBe(0);
    expect(dbNotifs).toHaveLength(1);

    // 3. Customer B cannot read or mutate Customer A's notification
    const custBList = await svc.findMyNotifications('custB-user-1', {});
    expect(custBList.data).toHaveLength(0);
    const custBMarkAttempt = await svc.markUnread(dbNotifs[0].id, 'custB-user-1');
    expect(custBMarkAttempt).toBeNull();
    expect(dbNotifs[0].isRead).toBe(true);
  });

  it('creates customer submission notification in PortalService.createOrder', async () => {
    const notificationsService: any = {
      notifyManagersActionRequired: jest.fn().mockResolvedValue(undefined),
      notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
      notifyCustomerByCustomerId: jest.fn().mockResolvedValue(1),
    };

    const mockTx: any = {
      coffeeOrigin: { findFirst: jest.fn().mockResolvedValue({ id: 'orig-1', name: 'Guji', portalDisplayName: 'Guji' }) },
      portalPriceList: { findFirst: jest.fn().mockResolvedValue({ id: 'p-1', pricePerKg: 1000 }) },
      order: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'ord-sub-1',
          orderNo: 'ORD-2026-0100',
          status: 'PENDING_APPROVAL',
          isUrgent: false,
          totalAmount: 11500,
          order_line_items: [{ id: 'li-1', originId: 'orig-1', weightKg: 10, roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN' }],
        }),
        update: jest.fn().mockResolvedValue({
          id: 'ord-sub-1',
          orderNo: 'ORD-2026-0100',
          status: 'PENDING_APPROVAL',
          isUrgent: false,
          requiresProduction: true,
          totalAmount: 11500,
        }),
      },
      orderLineItem: { update: jest.fn().mockResolvedValue({}) },
      inventoryLot: { findMany: jest.fn().mockResolvedValue([]) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    const mockPrisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'cust-u-1',
          portal_customer_id: 'cust-1',
          portal_customer: { id: 'cust-1', name: 'Sunrise Cafe', paymentTermsDays: 30, portalIsActive: true },
        }),
      },
      packageSize: { findFirst: jest.fn().mockResolvedValue({ id: 'pkg-1kg' }) },
      packingMaterial: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((cb: any) => cb(mockTx)),
    };

    const portalSvc = new PortalService(mockPrisma, {} as any, {} as any, notificationsService);
    await portalSvc.createOrder('cust-u-1', {
      lines: [{ originId: 'orig-1', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', quantityKg: 10 }],
    } as any);

    expect(notificationsService.notifyCustomerByCustomerId).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-1',
        type: 'ORDER',
        dedupeKey: 'cust-order-submitted-ord-sub-1',
        entityType: 'Order',
        entityId: 'ord-sub-1',
      }),
    );
  });

  it('creates transactional POD delivery completion notification in FulfillmentService.submitPod and deduplicates on retry', async () => {
    const dbNotifs: any[] = [];
    const mockPrisma: any = {
      deliveryRecord: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'del-1',
          deliveryNo: 'DEL-2026-0005',
          orderId: 'ord-5',
          fulfillmentId: 'ful-5',
          driverId: 'drv-1',
          status: 'OUT_FOR_DELIVERY',
          declaredWeightKg: 25,
          orders: {
            id: 'ord-5',
            orderNo: 'ORD-2026-0005',
            customerId: 'cust-5',
            totalAmount: 25000,
            customers: { id: 'cust-5', name: 'Bole Cafe', paymentTermsDays: 30 },
          },
        }),
        update: jest.fn().mockResolvedValue({
          id: 'del-1',
          deliveryNo: 'DEL-2026-0005',
          status: 'DELIVERED',
          deliveredAt: new Date('2026-11-30T10:00:00Z'),
        }),
      },
      inventoryReservation: { findMany: jest.fn().mockResolvedValue([]) },
      order: { update: jest.fn().mockResolvedValue({}) },
      orderFulfillment: { update: jest.fn().mockResolvedValue({}) },
      customerReceivable: { findUnique: jest.fn().mockResolvedValue({ id: 'rec-1', invoiceNo: 'INV-2026-0005' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      user: {
        findMany: jest.fn(({ where }: any) => {
          if (where.portal_customer_id === 'cust-5') {
            return Promise.resolve([{ id: 'cust-u-5', portal_customer: { isActive: true, portalIsActive: true } }]);
          }
          return Promise.resolve([]);
        }),
      },
      notification: {
        findFirst: jest.fn(({ where }: any) =>
          Promise.resolve(
            dbNotifs.find((n) => n.userId === where.userId && n.dedupeKey === where.dedupeKey) || null,
          ),
        ),
        create: jest.fn(({ data }: any) => {
          const row = { id: `n-${dbNotifs.length + 1}`, ...data };
          dbNotifs.push(row);
          return Promise.resolve(row);
        }),
      },
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
    };

    const fulSvc = new FulfillmentService(mockPrisma);
    await fulSvc.submitPod('del-1', 'drv-1', {
      recipientName: 'Abebe',
      deliveredQtyKg: 25,
      signatureData: 'data:image/png;base64,abc',
    });

    expect(dbNotifs).toHaveLength(1);
    expect(dbNotifs[0]).toMatchObject({
      userId: 'cust-u-5',
      type: 'DELIVERY',
      priority: 'HIGH',
      actionRequired: true,
      dedupeKey: 'cust-order-delivered-ord-5',
      entityType: 'Order',
      entityId: 'ord-5',
    });
    expect(dbNotifs[0].title).toContain('ORD-2026-0005');
    expect(dbNotifs[0].message).toContain('Abebe');

    // Simulate duplicate POD trigger (e.g. from second completion path) -> dedupeKey prevents duplicate
    await fulSvc.submitPod('del-1', 'drv-1', {
      recipientName: 'Abebe',
      deliveredQtyKg: 25,
      signatureData: 'data:image/png;base64,abc',
    });
    expect(dbNotifs).toHaveLength(1);
  });

  it('notifies customer on DeliveryService.complete and sends failure (never delivered) on DeliveryService.fail', async () => {
    const notificationsService: any = {
      notifyManagersEvent: jest.fn().mockResolvedValue(undefined),
      resolveActionableNotifications: jest.fn().mockResolvedValue(undefined),
      notifyCustomerByCustomerId: jest.fn().mockResolvedValue(1),
    };

    const mockPrisma: any = {
      deliveryRecord: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'del-9',
          deliveryNo: 'DEL-2026-0009',
          orderId: 'ord-9',
          driverId: 'drv-1',
          status: 'OUT_FOR_DELIVERY',
          recipientName: 'Hanna',
        }),
        update: jest.fn().mockResolvedValue({
          id: 'del-9',
          deliveryNo: 'DEL-2026-0009',
          orderId: 'ord-9',
          status: 'FAILED',
          orders: { id: 'ord-9', orderNo: 'ORD-2026-0009', customerId: 'cust-9', customers: { name: 'Hanna Cafe' } },
        }),
      },
      $transaction: jest.fn((cb: any) => cb(mockPrisma)),
    };

    const delSvc = new DeliveryService(mockPrisma, notificationsService);
    await delSvc.fail('del-9', { failureReason: 'Shop closed' }, { id: 'drv-1', role: UserRole.DELIVERY_DRIVER });

    expect(notificationsService.notifyCustomerByCustomerId).toHaveBeenCalledTimes(1);
    expect(notificationsService.notifyCustomerByCustomerId).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust-9',
        type: 'DELIVERY',
        dedupeKey: 'cust-delivery-failed-del-9',
        entityType: 'Order',
        entityId: 'ord-9',
      }),
    );
    expect(notificationsService.notifyCustomerByCustomerId.mock.calls[0][0].title).not.toContain('Delivered');
  });
});
