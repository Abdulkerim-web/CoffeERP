"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const client_1 = require("@prisma/client");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const packaging_controller_1 = require("../packaging/packaging.controller");
const roasted_handover_controller_1 = require("./roasted-handover.controller");
const roasted_handover_service_1 = require("./roasted-handover.service");
describe('RoastedHandoverService & Custody RBAC', () => {
    let service;
    let dbHandovers;
    let dbLots;
    let dbLedgers;
    let dbOrderLines;
    let dbAudits;
    let mockNotifications;
    const mockBatch = {
        id: 'batch-rb-002',
        batchNo: 'RB-2026-002',
        status: 'COMPLETED',
        greenInputKg: 144.5,
        roastedOutputKg: 120,
        roastLevel: 'MEDIUM_DARK',
        outputLotId: 'lot-0004',
        roasting_jobs: {
            id: 'job-rst-9',
            jobNo: 'RST-ORD-9',
            originId: 'orig-jimma',
            orderId: 'ord-haset-0008',
            customerTargetKg: 100,
            reserveTargetKg: 20,
            coffee_origins: { id: 'orig-jimma', name: 'Jimma' },
            orders: { id: 'ord-haset-0008', orderNo: 'ORD-2026-0008', isUrgent: false },
        },
    };
    beforeEach(() => {
        dbHandovers = [];
        dbLedgers = [];
        dbAudits = [];
        dbOrderLines = [
            {
                id: 'line-haset-1',
                orderId: 'ord-haset-0008',
                originId: 'orig-jimma',
                roastLevel: 'MEDIUM_DARK',
                productForm: 'WHOLE_BEAN',
                weightKg: 100,
                producedQtyKg: 0,
            },
        ];
        dbLots = [
            {
                id: 'lot-0004',
                lotNo: 'LOT-2026-0004',
                originId: 'orig-jimma',
                type: 'ROASTED',
                roastLevel: 'MEDIUM_DARK',
                productForm: 'WHOLE_BEAN',
                totalWeightKg: 120,
                availableWeightKg: 0,
                reservedWeightKg: 0,
                isReserveStock: false,
                reserveAllocatedKg: 0,
                custodyStatus: client_1.RoastedCustodyStatus.ROASTED_WITH_ROASTER,
            },
        ];
        mockNotifications = {
            notifyRolesIdempotent: jest.fn(() => Promise.resolve()),
            resolveActionableNotifications: jest.fn(() => Promise.resolve()),
        };
        const hydrate = (h) => ({
            ...h,
            roasting_batch: mockBatch,
            roasting_job: mockBatch.roasting_jobs,
            inventory_lot: dbLots.find((l) => l.id === h.lotId),
            order: mockBatch.roasting_jobs.orders,
            coffee_origins: { id: 'orig-jimma', name: 'Jimma' },
        });
        const mockPrisma = {
            roastingBatch: {
                findUnique: jest.fn(({ where }) => {
                    if (where.id !== mockBatch.id)
                        return Promise.resolve(null);
                    const existingHo = dbHandovers.find((h) => h.roastingBatchId === mockBatch.id);
                    return Promise.resolve({
                        ...mockBatch,
                        output_lot: dbLots.find((l) => l.id === mockBatch.outputLotId),
                        roasted_handover: existingHo ? hydrate(existingHo) : null,
                    });
                }),
            },
            roastedCoffeeHandover: {
                findFirst: jest.fn(() => Promise.resolve(dbHandovers[0] ? { handoverNo: dbHandovers[0].handoverNo } : null)),
                findUnique: jest.fn(({ where }) => {
                    const found = dbHandovers.find((h) => h.id === where.id);
                    return Promise.resolve(found ? hydrate(found) : null);
                }),
                findMany: jest.fn(({ where }) => {
                    return Promise.resolve(dbHandovers.filter((h) => (!where.orderId || h.orderId === where.orderId) &&
                        (!where.status || h.status === where.status)));
                }),
                create: jest.fn(({ data }) => {
                    const row = { id: `ho-${dbHandovers.length + 1}`, sentAt: new Date(), returnCount: 0, ...data };
                    dbHandovers.push(row);
                    return Promise.resolve(hydrate(row));
                }),
                updateMany: jest.fn(({ where, data }) => {
                    const idx = dbHandovers.findIndex((h) => h.id === where.id &&
                        (!where.status?.in || where.status.in.includes(h.status)));
                    if (idx === -1)
                        return Promise.resolve({ count: 0 });
                    dbHandovers[idx] = { ...dbHandovers[idx], ...data };
                    return Promise.resolve({ count: 1 });
                }),
                update: jest.fn(({ where, data }) => {
                    const idx = dbHandovers.findIndex((h) => h.id === where.id);
                    dbHandovers[idx] = { ...dbHandovers[idx], ...data };
                    return Promise.resolve(hydrate(dbHandovers[idx]));
                }),
            },
            inventoryLot: {
                findUnique: jest.fn(({ where }) => Promise.resolve(dbLots.find((l) => l.id === where.id) || null)),
                update: jest.fn(({ where, data }) => {
                    const idx = dbLots.findIndex((l) => l.id === where.id);
                    dbLots[idx] = { ...dbLots[idx], ...data };
                    return Promise.resolve(dbLots[idx]);
                }),
            },
            inventoryLedger: {
                create: jest.fn(({ data }) => {
                    const entry = { id: `led-${dbLedgers.length + 1}`, ...data };
                    dbLedgers.push(entry);
                    return Promise.resolve(entry);
                }),
            },
            order: {
                findUnique: jest.fn(({ where }) => Promise.resolve({
                    id: where.id,
                    orderNo: 'ORD-2026-0008',
                    order_line_items: dbOrderLines,
                })),
            },
            orderLineItem: {
                update: jest.fn(({ where, data }) => {
                    const idx = dbOrderLines.findIndex((l) => l.id === where.id);
                    dbOrderLines[idx] = { ...dbOrderLines[idx], ...data };
                    return Promise.resolve(dbOrderLines[idx]);
                }),
            },
            auditLog: {
                create: jest.fn(({ data }) => {
                    dbAudits.push(data);
                    return Promise.resolve(data);
                }),
            },
            $transaction: jest.fn((cb) => cb(mockPrisma)),
        };
        service = new roasted_handover_service_1.RoastedHandoverService(mockPrisma, mockNotifications);
    });
    it('completes full Haset handover lifecycle: send -> return -> resubmit -> accept -> idempotent retry', async () => {
        await expect(service.sendToStorekeeper('roaster-1', { roastingBatchId: mockBatch.id, roasterReportedKg: 125 })).rejects.toThrow(common_1.BadRequestException);
        const sendRes = await service.sendToStorekeeper('roaster-1', {
            roastingBatchId: mockBatch.id,
            roasterReportedKg: 120,
            roasterNotes: '6 bags x 20 kg',
        });
        expect(sendRes.success).toBe(true);
        expect(sendRes.alreadySent).toBe(false);
        expect(sendRes.handover.customerAllocatedKg).toBe(100);
        expect(sendRes.handover.reserveAllocatedKg).toBe(20);
        expect(dbLots[0].custodyStatus).toBe(client_1.RoastedCustodyStatus.IN_TRANSIT_TO_STOREKEEPER);
        expect(dbLots[0].availableWeightKg).toBe(0);
        const dupSend = await service.sendToStorekeeper('roaster-1', {
            roastingBatchId: mockBatch.id,
            roasterReportedKg: 120,
        });
        expect(dupSend.alreadySent).toBe(true);
        expect(dbHandovers).toHaveLength(1);
        await expect(service.returnForReview(sendRes.handover.id, 'sk-1', { storekeeperReceivedKg: 118.5, returnReason: '   ' })).rejects.toThrow('reason is mandatory');
        const retRes = await service.returnForReview(sendRes.handover.id, 'sk-1', {
            storekeeperReceivedKg: 118.5,
            returnReason: 'Scale showed 118.5 kg instead of 120 kg',
        });
        expect(retRes.handover.status).toBe(client_1.RoastedHandoverStatus.RETURNED_FOR_REVIEW);
        expect(retRes.handover.weightDifferenceKg).toBe(-1.5);
        expect(dbLots[0].custodyStatus).toBe(client_1.RoastedCustodyStatus.RETURNED_TO_ROASTER);
        expect(dbLots[0].availableWeightKg).toBe(0);
        await expect(service.acceptReceipt(sendRes.handover.id, 'sk-1', { storekeeperReceivedKg: 118.5 })).rejects.toThrow(common_1.BadRequestException);
        const resubRes = await service.resubmit(sendRes.handover.id, 'roaster-1', {
            roasterReportedKg: 119,
            roasterNotes: 'Rechecked scale',
        });
        expect(resubRes.handover.status).toBe(client_1.RoastedHandoverStatus.RESUBMITTED);
        expect(dbLots[0].custodyStatus).toBe(client_1.RoastedCustodyStatus.IN_TRANSIT_TO_STOREKEEPER);
        expect(dbLots[0].availableWeightKg).toBe(0);
        const accRes = await service.acceptReceipt(sendRes.handover.id, 'sk-1', {
            storekeeperReceivedKg: 119,
            storekeeperNotes: 'Verified on receiving scale',
        });
        expect(accRes.success).toBe(true);
        expect(accRes.alreadyAccepted).toBe(false);
        expect(dbLots[0].custodyStatus).toBe(client_1.RoastedCustodyStatus.ACCEPTED_BY_STOREKEEPER);
        expect(dbLots[0].totalWeightKg).toBe(119);
        expect(dbLots[0].availableWeightKg).toBe(119);
        expect(dbLots[0].isReserveStock).toBe(true);
        expect(dbLots[0].reserveAllocatedKg).toBe(19);
        expect(dbOrderLines[0].producedQtyKg).toBe(100);
        expect(dbLedgers).toHaveLength(1);
        const retryAcc = await service.acceptReceipt(sendRes.handover.id, 'sk-1', {
            storekeeperReceivedKg: 119,
        });
        expect(retryAcc.alreadyAccepted).toBe(true);
        expect(dbLedgers).toHaveLength(1);
        expect(dbLots[0].availableWeightKg).toBe(119);
    });
    it('enforces strict Storekeeper-only operational RBAC on PackagingController and separation of duties on RoastedHandoverController', () => {
        const reflector = new core_1.Reflector();
        const pkgOps = ['create', 'assignLots', 'startJob', 'complete', 'cancel', 'replenishMaterial'];
        for (const method of pkgOps) {
            const roles = reflector.get(roles_decorator_1.ROLES_KEY, packaging_controller_1.PackagingController.prototype[method]);
            expect(roles).toEqual([client_1.UserRole.STORE_KEEPER]);
        }
        expect(reflector.get(roles_decorator_1.ROLES_KEY, roasted_handover_controller_1.RoastedHandoverController.prototype.send)).toEqual([
            client_1.UserRole.HEAD_ROASTER,
        ]);
        expect(reflector.get(roles_decorator_1.ROLES_KEY, roasted_handover_controller_1.RoastedHandoverController.prototype.resubmit)).toEqual([
            client_1.UserRole.HEAD_ROASTER,
        ]);
        expect(reflector.get(roles_decorator_1.ROLES_KEY, roasted_handover_controller_1.RoastedHandoverController.prototype.accept)).toEqual([
            client_1.UserRole.STORE_KEEPER,
        ]);
        expect(reflector.get(roles_decorator_1.ROLES_KEY, roasted_handover_controller_1.RoastedHandoverController.prototype.returnForReview)).toEqual([
            client_1.UserRole.STORE_KEEPER,
        ]);
    });
});
//# sourceMappingURL=roasted-handover.service.spec.js.map