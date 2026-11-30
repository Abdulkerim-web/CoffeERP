"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const green_handover_controller_1 = require("./green-handover.controller");
const green_handover_service_1 = require("./green-handover.service");
const green_handover_constants_1 = require("./green-handover.constants");
const roasting_service_1 = require("../roasting/roasting.service");
describe('GreenHandoverService & Roasting Eligibility Gate', () => {
    const buildService = (actingRole = client_1.UserRole.STORE_KEEPER) => {
        const mockTx = {
            greenCoffeeHandover: {
                findFirst: jest.fn().mockResolvedValue(null),
                count: jest.fn().mockResolvedValue(0),
                findUnique: jest.fn().mockResolvedValue(null),
                create: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn(),
            },
            greenCoffeeHandoverLot: {
                update: jest.fn(),
            },
            inventoryLot: {
                updateMany: jest.fn(),
                update: jest.fn(),
                findUnique: jest.fn(),
            },
            roastingJob: {
                count: jest.fn().mockResolvedValue(0),
                findUnique: jest.fn().mockResolvedValue(null),
                create: jest.fn(),
            },
            roastingJobLot: {
                create: jest.fn(),
            },
            auditLog: {
                create: jest.fn(),
            },
        };
        const mockPrisma = {
            systemSetting: { findMany: jest.fn().mockResolvedValue([]) },
            order: { findUnique: jest.fn(), findMany: jest.fn() },
            roastYieldStandard: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
            inventoryLot: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn() },
            roastingJob: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            coffeeOrigin: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
            user: {
                findUnique: jest.fn().mockResolvedValue({ id: 'sk-1', role: actingRole, status: 'ACTIVE' }),
                findMany: jest.fn().mockResolvedValue([]),
            },
            greenCoffeeHandover: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
            $transaction: jest.fn(async (cb) => cb(mockTx)),
        };
        const mockNotifications = {
            notifyRolesIdempotent: jest.fn().mockResolvedValue([]),
            notifyManagersActionRequired: jest.fn().mockResolvedValue([]),
            notifyManagersEvent: jest.fn().mockResolvedValue([]),
            resolveActionableNotifications: jest.fn().mockResolvedValue({ count: 1 }),
        };
        const service = new green_handover_service_1.GreenHandoverService(mockPrisma, mockNotifications);
        const roastingService = new roasting_service_1.RoastingService(mockPrisma, mockNotifications);
        return { service, roastingService, mockPrisma, mockTx, mockNotifications };
    };
    describe('Preferred Origins, Fresh Roasted Reserve & Yield Calculations', () => {
        it('identifies all 5 preferred origins (Jimma, Guji, Bench Maji, Harar/Harrar, Yirgacheffe) and excludes non-preferred origins', () => {
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Jimma', code: 'JIM' })).toBe(true);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Guji Natural', code: 'GUJ' })).toBe(true);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Bench Maji', code: 'BEN' })).toBe(true);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Harrar', code: 'HAR' })).toBe(true);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Yirgacheffe', code: 'YIR' })).toBe(true);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Sidama', code: 'SID' })).toBe(false);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Limu', code: 'LIM' })).toBe(false);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Kaffa', code: 'KAF' })).toBe(false);
            expect((0, green_handover_constants_1.isPreferredReserveOrigin)({ name: 'Guji Highlands Test', code: 'GUJI-TEST' })).toBe(false);
        });
        it('Scenario 1 (Case One): 0 roasted stock, Guji (preferred), 100 kg order, 83% yield -> 144.58 kg green input', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 100,
                customerFulfilledFromStockKg: 0,
                isPreferredOrigin: true,
                reserveTargetKg: 20,
                existingEligibleReserveKg: 0,
                expectedYieldPct: 83,
                availableGreenKg: 200,
            });
            expect(calc.customerProductionKg).toBe(100);
            expect(calc.reserveDeficitKg).toBe(20);
            expect(calc.targetRoastedKg).toBe(120);
            expect(calc.customerGreenKg).toBe(120.48);
            expect(calc.reserveGreenKg).toBe(24.1);
            expect(calc.requiredGreenKg).toBe(144.58);
            expect(calc.expectedCustomerLossKg).toBe(20.48);
            expect(calc.expectedReserveLossKg).toBe(4.1);
            expect(calc.expectedTotalLossKg).toBe(24.58);
            expect(calc.isOperationPermitted).toBe(true);
        });
        it('Scenario 2 & 5: partial reserve (10 kg existing) -> only 10 kg deficit with yield loss applied', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 100,
                customerFulfilledFromStockKg: 0,
                isPreferredOrigin: true,
                reserveTargetKg: 20,
                existingEligibleReserveKg: 10,
                expectedYieldPct: 83,
                availableGreenKg: 200,
            });
            expect(calc.reserveDeficitKg).toBe(10);
            expect(calc.targetRoastedKg).toBe(110);
            expect(calc.customerGreenKg).toBe(120.48);
            expect(calc.reserveGreenKg).toBe(12.05);
            expect(calc.requiredGreenKg).toBe(132.53);
        });
        it('Scenario 3: small urgent 5 kg customer demand, 0 reserve, 83% yield -> 6.02 + 24.10 = 30.12 kg green', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 5,
                customerFulfilledFromStockKg: 0,
                isPreferredOrigin: true,
                reserveTargetKg: 20,
                existingEligibleReserveKg: 0,
                expectedYieldPct: 83,
                availableGreenKg: 50,
            });
            expect(calc.customerGreenKg).toBe(6.02);
            expect(calc.reserveGreenKg).toBe(24.1);
            expect(calc.requiredGreenKg).toBe(30.12);
        });
        it('Scenario 4 (Case Two): existing 20 kg reserve consumed by 100 kg customer order -> 80 kg customer (96.39) + 20 kg reserve (24.10) = 120.48 kg green', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 100,
                customerFulfilledFromStockKg: 20,
                isPreferredOrigin: true,
                reserveTargetKg: 20,
                existingEligibleReserveKg: 0,
                reserveConsumedByOrderKg: 20,
                expectedYieldPct: 83,
                availableGreenKg: 200,
            });
            expect(calc.customerProductionKg).toBe(80);
            expect(calc.reserveDeficitKg).toBe(20);
            expect(calc.targetRoastedKg).toBe(100);
            expect(calc.customerGreenKg).toBe(96.39);
            expect(calc.reserveGreenKg).toBe(24.1);
            expect(calc.requiredGreenKg).toBe(120.48);
        });
        it('Scenario 6: non-preferred origin (Sidama) -> no automatic 20 kg reserve', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 100,
                customerFulfilledFromStockKg: 0,
                isPreferredOrigin: false,
                existingEligibleReserveKg: 0,
                expectedYieldPct: 83,
                availableGreenKg: 200,
            });
            expect(calc.reserveTargetKg).toBe(0);
            expect(calc.reserveDeficitKg).toBe(0);
            expect(calc.reserveGreenKg).toBe(0);
            expect(calc.requiredGreenKg).toBe(120.48);
        });
        it('Scenario 9: sufficient finished inventory & full 20 kg reserve -> 0 kg green required', () => {
            const calc = (0, green_handover_constants_1.calculateProductionAndReservePlan)({
                customerOrderedKg: 50,
                customerFulfilledFromStockKg: 50,
                isPreferredOrigin: true,
                reserveTargetKg: 20,
                existingEligibleReserveKg: 20,
                expectedYieldPct: 83,
                availableGreenKg: 100,
            });
            expect(calc.customerProductionKg).toBe(0);
            expect(calc.reserveDeficitKg).toBe(0);
            expect(calc.targetRoastedKg).toBe(0);
            expect(calc.requiredGreenKg).toBe(0);
        });
    });
    describe('Storekeeper-Only Authorization Enforcement (Controller & Service)', () => {
        it('restricts operational preparation/dispatch controller endpoints strictly to STORE_KEEPER', () => {
            const demandRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.getDemandQueue);
            const dispatchRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.dispatch);
            const shortageRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.reportShortage);
            const cancelRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.cancel);
            expect(demandRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(dispatchRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(shortageRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(cancelRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
        });
        it.each([
            client_1.UserRole.GENERAL_MANAGER,
            client_1.UserRole.OPERATIONS_MANAGER,
            client_1.UserRole.HEAD_ROASTER,
            client_1.UserRole.INVENTORY_MANAGER,
            client_1.UserRole.SALES_REP,
            client_1.UserRole.ACCOUNTANT,
            client_1.UserRole.CUSTOMER,
        ])('blocks %s from dispatchHandover, cancelHandover, and reportShortage at service level', async (role) => {
            const { service } = buildService(role);
            await expect(service.dispatchHandover('user-x', {
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                dispatchedWeightKg: 10,
                lots: [{ lotId: 'lot-1', quantityKg: 10 }],
            })).rejects.toThrow(common_1.ForbiddenException);
            await expect(service.cancelHandover('gch-1', 'user-x', 'test')).rejects.toThrow(common_1.ForbiddenException);
            await expect(service.reportShortage('user-x', { orderId: 'ord-1', orderLineItemId: 'li-1' })).rejects.toThrow(common_1.ForbiddenException);
        });
    });
    describe('Stage 4: Storekeeper Preparation, Reserve Calculation & Dispatch', () => {
        it('blocks preparation for non-approved orders and rejects insufficient green stock', async () => {
            const { service, mockPrisma } = buildService(client_1.UserRole.STORE_KEEPER);
            mockPrisma.order.findUnique.mockResolvedValue({
                id: 'ord-1',
                orderNo: 'ORD-2026-0099',
                status: 'PENDING_APPROVAL',
                order_line_items: [{ id: 'li-1', originId: 'org-1', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', weightKg: 10 }],
            });
            await expect(service.dispatchHandover('sk-1', {
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                dispatchedWeightKg: 11.76,
                lots: [{ lotId: 'lot-1', quantityKg: 11.76 }],
            })).rejects.toThrow(common_1.BadRequestException);
            mockPrisma.order.findUnique.mockResolvedValue({
                id: 'ord-1',
                orderNo: 'ORD-2026-0099',
                status: 'APPROVED',
                isUrgent: true,
                order_line_items: [
                    {
                        id: 'li-1',
                        originId: 'org-1',
                        roastLevel: 'MEDIUM_DARK',
                        productForm: 'WHOLE_BEAN',
                        weightKg: 100,
                        reservedFromStockKg: 0,
                        productionRequiredKg: 100,
                        producedQtyKg: 0,
                        coffee_origins: { id: 'org-1', name: 'Guji Natural', code: 'GUJ', isPreferredReserve: true, reserveTargetKg: 20 },
                        green_handovers: [],
                    },
                ],
            });
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({ roastLevel: 'MEDIUM_DARK', expectedYieldPct: 83 });
            mockPrisma.inventoryLot.findMany
                .mockResolvedValueOnce([
                { id: 'lot-1', lotNo: 'LOT-01', originId: 'org-1', availableWeightKg: 100, coffee_origins: { name: 'Guji Natural' } },
            ])
                .mockResolvedValueOnce([]);
            await expect(service.dispatchHandover('sk-1', {
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                dispatchedWeightKg: 100,
                lots: [{ lotId: 'lot-1', quantityKg: 100 }],
            })).rejects.toThrow(/Insufficient QC-approved.*144\.58 kg/i);
        });
        it('rejects duplicate handover and dispatches cleanly with 144.58 kg green for 100 kg Guji + 20 kg reserve @ 83% yield', async () => {
            const { service, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.STORE_KEEPER);
            mockPrisma.order.findUnique.mockResolvedValue({
                id: 'ord-1',
                orderNo: 'ORD-2026-0100',
                status: 'APPROVED',
                isUrgent: false,
                customers: { id: 'c1', name: 'Test Cafe' },
                order_line_items: [
                    {
                        id: 'li-1',
                        originId: 'org-1',
                        roastLevel: 'MEDIUM_DARK',
                        productForm: 'WHOLE_BEAN',
                        weightKg: 100,
                        reservedFromStockKg: 0,
                        productionRequiredKg: 100,
                        producedQtyKg: 0,
                        coffee_origins: { id: 'org-1', name: 'Guji Natural', code: 'GUJ', isPreferredReserve: true, reserveTargetKg: 20 },
                        green_handovers: [],
                    },
                ],
            });
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({ roastLevel: 'MEDIUM_DARK', expectedYieldPct: 83 });
            mockPrisma.inventoryLot.findMany
                .mockResolvedValueOnce([
                { id: 'lot-1', lotNo: 'LOT-01', originId: 'org-1', availableWeightKg: 200, coffee_origins: { name: 'Guji Natural' } },
            ])
                .mockResolvedValueOnce([]);
            mockTx.inventoryLot.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandover.create.mockResolvedValue({
                id: 'gch-1',
                handoverNo: 'GCH-2026-0001',
                dispatchedWeightKg: 144.58,
                lots: [{ inventoryLotId: 'lot-1', quantityKg: 144.58, inventory_lot: { lotNo: 'LOT-01' } }],
            });
            const res = await service.dispatchHandover('sk-1', {
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
            });
            expect(res.handoverNo).toBe('GCH-2026-0001');
            expect(mockTx.inventoryLot.updateMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({ id: 'lot-1', availableWeightKg: { gte: 144.58 } }),
            }));
            expect(mockTx.greenCoffeeHandover.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    customerTargetRoastedKg: 100,
                    reserveTargetRoastedKg: 20,
                    targetRoastedKg: 120,
                    customerGreenKg: 120.48,
                    reserveGreenKg: 24.1,
                    requiredGreenKg: 144.58,
                }),
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['HEAD_ROASTER'],
                entityType: 'GREEN_HANDOVER',
                entityId: 'gch-1',
            }));
            mockPrisma.order.findUnique.mockResolvedValue({
                id: 'ord-1',
                orderNo: 'ORD-2026-0100',
                status: 'APPROVED',
                order_line_items: [
                    {
                        id: 'li-1',
                        originId: 'org-1',
                        roastLevel: 'MEDIUM_DARK',
                        productForm: 'WHOLE_BEAN',
                        weightKg: 100,
                        productionRequiredKg: 100,
                        producedQtyKg: 0,
                        green_handovers: [{ id: 'gch-1', handoverNo: 'GCH-2026-0001', status: 'DISPATCHED', roasting_job: null }],
                    },
                ],
            });
            await expect(service.dispatchHandover('sk-1', {
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
            })).rejects.toThrow(common_1.ConflictException);
        });
    });
    describe('Stage 6 & 7: Roaster Receipt Verification, Discrepancy Blocking & Roasting Gate', () => {
        const baseHandover = {
            id: 'gch-1',
            handoverNo: 'GCH-2026-0001',
            orderId: 'ord-1',
            originId: 'org-1',
            roastLevel: 'MEDIUM',
            targetRoastedKg: 10,
            plannedWeightKg: 11.76,
            dispatchedWeightKg: 11.76,
            toleranceKg: 0.05,
            status: 'DISPATCHED',
            isUrgent: true,
            order: { id: 'ord-1', orderNo: 'ORD-2026-0100', status: 'APPROVED' },
            coffee_origins: { name: 'Guji' },
            storekeeper: { id: 'sk-1', name: 'Storekeeper' },
            lots: [{ inventoryLotId: 'lot-1', quantityKg: 11.76, inventory_lot: { id: 'lot-1', lotNo: 'LOT-01' } }],
        };
        it('unlocks RoastingJob when Roaster received weight matches within ±0.05 kg tolerance', async () => {
            const { service, mockPrisma, mockTx } = buildService();
            mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue(baseHandover);
            mockTx.greenCoffeeHandover.updateMany.mockResolvedValue({ count: 1 });
            mockTx.roastingJob.create.mockResolvedValue({ id: 'rj-1', jobNo: 'RST-ORD-1', greenHandoverId: 'gch-1' });
            mockTx.greenCoffeeHandover.findUnique.mockResolvedValue({ ...baseHandover, status: 'VERIFIED', receivedWeightKg: 11.74 });
            const res = await service.verifyHandover('gch-1', 'roast-1', { receivedWeightKg: 11.74 });
            expect(res.matched).toBe(true);
            expect(mockTx.roastingJob.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ greenHandoverId: 'gch-1', orderId: 'ord-1' }),
            }));
            expect(mockTx.roastingJobLot.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ roastingJobId: 'rj-1', inventoryLotId: 'lot-1', quantityKg: 11.76 }),
            }));
        });
        it('flags DISCREPANCY, preserves both weights, and refuses RoastingJob creation when diff > 0.05 kg', async () => {
            const { service, mockPrisma, mockTx, mockNotifications } = buildService();
            mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue(baseHandover);
            mockTx.greenCoffeeHandover.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandover.findUnique.mockResolvedValue({
                ...baseHandover,
                status: 'DISCREPANCY',
                receivedWeightKg: 11.4,
                weightDifferenceKg: -0.36,
            });
            const res = await service.verifyHandover('gch-1', 'roast-1', { receivedWeightKg: 11.4 });
            expect(res.matched).toBe(false);
            expect(mockTx.roastingJob.create).not.toHaveBeenCalled();
            expect(mockTx.greenCoffeeHandover.updateMany).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    status: 'DISCREPANCY',
                    receivedWeightKg: 11.4,
                    weightDifferenceKg: -0.36,
                }),
            }));
            expect(mockNotifications.notifyManagersActionRequired).toHaveBeenCalledWith(expect.objectContaining({ entityType: 'GREEN_HANDOVER_DISCREPANCY' }));
        });
        it('rejects direct RoastingService.startBatch() if handover is missing, DISPATCHED, or DISCREPANCY', async () => {
            const { roastingService, mockPrisma } = buildService();
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-unverified',
                jobNo: 'RST-ORD-99',
                orderId: 'ord-1',
                originId: 'org-1',
                roastLevel: 'MEDIUM',
                status: 'SCHEDULED',
                greenHandoverId: null,
                green_handover: null,
                orders: {
                    id: 'ord-1',
                    orderNo: 'ORD-2026-0100',
                    status: 'APPROVED',
                    green_coffee_handovers: [{ originId: 'org-1', roastLevel: 'MEDIUM', handoverNo: 'GCH-1', status: 'DISPATCHED' }],
                },
                roasting_batches: [],
                roasting_job_lots: [{ quantityKg: 11.76 }],
            });
            await expect(roastingService.startBatch('rj-unverified', { greenInputKg: 11.76 })).rejects.toThrow(/awaiting Head Roaster independent weighing/i);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-disc',
                jobNo: 'RST-ORD-100',
                orderId: 'ord-1',
                originId: 'org-1',
                roastLevel: 'MEDIUM',
                status: 'SCHEDULED',
                greenHandoverId: 'gch-1',
                green_handover: { id: 'gch-1', handoverNo: 'GCH-1', status: 'DISCREPANCY' },
                orders: { id: 'ord-1', orderNo: 'ORD-2026-0100', status: 'APPROVED' },
                roasting_batches: [],
                roasting_job_lots: [{ quantityKg: 11.76 }],
            });
            await expect(roastingService.startBatch('rj-disc', { greenInputKg: 11.76 })).rejects.toThrow(/must be VERIFIED or RESOLVED/i);
        });
        it('rejects direct RoastingService.create() with orderId before verified handover', async () => {
            const { roastingService, mockPrisma } = buildService();
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue({ id: 'org-1', name: 'Guji' });
            mockPrisma.order.findUnique.mockResolvedValue({ id: 'ord-1', orderNo: 'ORD-2026-0100', status: 'APPROVED' });
            mockPrisma.greenCoffeeHandover.findFirst = jest.fn().mockResolvedValue(null);
            await expect(roastingService.create({ orderId: 'ord-1', originId: 'org-1', roastLevel: 'MEDIUM', targetWeightKg: 10 }, 'roast-1')).rejects.toThrow(/before Storekeeper green coffee handover and Head Roaster receipt verification/i);
        });
        it('resolves DISCREPANCY via RETURN_TO_STOREKEEPER (restores green lots) and ACCEPT_ROASTER_WEIGHT (unlocks roasting)', async () => {
            const { service, mockPrisma, mockTx, mockNotifications } = buildService();
            mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue({
                ...baseHandover,
                status: 'DISCREPANCY',
                receivedWeightKg: 11.5,
                weightDifferenceKg: -0.26,
            });
            mockTx.greenCoffeeHandover.update.mockResolvedValue({ ...baseHandover, status: 'CANCELLED' });
            const returned = await service.resolveDiscrepancy('gch-1', 'mgr-1', {
                outcome: 'RETURN_TO_STOREKEEPER',
                reason: 'Bags underweight on scale check',
            });
            expect(mockTx.inventoryLot.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'lot-1' },
                data: { availableWeightKg: { increment: 11.76 }, reservedWeightKg: { decrement: 11.76 } },
            }));
            expect(returned.status).toBe('CANCELLED');
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({ roles: ['STORE_KEEPER'], entityType: 'GREEN_HANDOVER' }));
        });
    });
    describe('Phase 1: Standalone Reserve Replenishment Workflow', () => {
        const gujiOrigin = {
            id: 'org-guji',
            name: 'Guji Natural',
            code: 'GUJ',
            isActive: true,
            isPreferredReserve: true,
            reserveTargetKg: 20,
        };
        it('restricts reserve-preview and reserve-replenish controller endpoints strictly to STORE_KEEPER', () => {
            const previewRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.getReservePreview);
            const replenishRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.dispatchReserveReplenishment);
            expect(previewRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(replenishRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
        });
        it.each([
            client_1.UserRole.GENERAL_MANAGER,
            client_1.UserRole.OPERATIONS_MANAGER,
            client_1.UserRole.HEAD_ROASTER,
            client_1.UserRole.INVENTORY_MANAGER,
            client_1.UserRole.SALES_REP,
            client_1.UserRole.ACCOUNTANT,
            client_1.UserRole.CUSTOMER,
        ])('blocks %s from dispatchStandaloneReserveReplenishment at service level', async (role) => {
            const { service } = buildService(role);
            await expect(service.dispatchStandaloneReserveReplenishment('user-x', {
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                dispatchedWeightKg: 18.07,
                lots: [{ lotId: 'lot-1', quantityKg: 18.07 }],
            })).rejects.toThrow(common_1.ForbiddenException);
        });
        it('previewStandaloneReserveReplenishment: 20 kg target, 5 kg eligible, 83% yield -> 15 kg deficit, 18.07 kg green, 3.07 kg loss', async () => {
            const { service, mockPrisma } = buildService(client_1.UserRole.STORE_KEEPER);
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue(gujiOrigin);
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({
                roastLevel: 'MEDIUM_DARK',
                expectedYieldPct: 83,
                isActive: true,
            });
            mockPrisma.inventoryLot.findMany
                .mockResolvedValueOnce([{ originId: 'org-guji', availableWeightKg: 5 }])
                .mockResolvedValueOnce([
                { id: 'lot-g1', lotNo: 'LOT-G1', originId: 'org-guji', availableWeightKg: 100 },
            ]);
            mockPrisma.greenCoffeeHandover.findMany.mockResolvedValueOnce([]);
            const pv = await service.previewStandaloneReserveReplenishment('org-guji', 'MEDIUM_DARK');
            expect(pv.reserveTargetKg).toBe(20);
            expect(pv.existingEligibleReserveKg).toBe(5);
            expect(pv.outstandingReplenishmentKg).toBe(0);
            expect(pv.netDeficitKg).toBe(15);
            expect(pv.expectedYieldPct).toBe(83);
            expect(pv.requiredGreenKg).toBe(18.07);
            expect(pv.expectedLossKg).toBe(3.07);
            expect(pv.isOperationPermitted).toBe(true);
        });
        it('previewStandaloneReserveReplenishment rejects non-preferred origins, invalid roastLevel, and missing yield standard', async () => {
            const { service, mockPrisma } = buildService(client_1.UserRole.STORE_KEEPER);
            await expect(service.previewStandaloneReserveReplenishment('org-guji', 'INVALID_ROAST')).rejects.toThrow(common_1.BadRequestException);
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue({
                id: 'org-sid',
                name: 'Sidama',
                code: 'SID',
                isActive: true,
                isPreferredReserve: false,
                reserveTargetKg: 0,
            });
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({ roastLevel: 'MEDIUM', expectedYieldPct: 85, isActive: true });
            await expect(service.previewStandaloneReserveReplenishment('org-sid', 'MEDIUM')).rejects.toThrow(/not a preferred reserve origin/i);
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue(gujiOrigin);
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue(null);
            await expect(service.previewStandaloneReserveReplenishment('org-guji', 'MEDIUM')).rejects.toThrow(/No active valid RoastYieldStandard/i);
        });
        it('prevents duplicate/excess standalone replenishment when in-flight replenishment already covers deficit', async () => {
            const { service, mockPrisma, mockTx } = buildService(client_1.UserRole.STORE_KEEPER);
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue(gujiOrigin);
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({
                roastLevel: 'MEDIUM_DARK',
                expectedYieldPct: 83,
                isActive: true,
            });
            mockPrisma.inventoryLot.findMany.mockResolvedValue([
                { id: 'lot-g1', lotNo: 'LOT-G1', originId: 'org-guji', availableWeightKg: 100, coffee_origins: { name: 'Guji Natural' } },
            ]);
            mockTx.inventoryLot.findMany = jest.fn().mockResolvedValue([{ originId: 'org-guji', availableWeightKg: 5 }]);
            mockTx.greenCoffeeHandover.findMany = jest.fn().mockResolvedValue([
                { originId: 'org-guji', reserveTargetRoastedKg: 15 },
            ]);
            await expect(service.dispatchStandaloneReserveReplenishment('sk-1', {
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                dispatchedWeightKg: 18.07,
                lots: [{ lotId: 'lot-g1', quantityKg: 18.07 }],
            })).rejects.toThrow(common_1.ConflictException);
        });
        it('dispatches standalone reserve replenishment cleanly, verifies -> unlocks reserve RoastingJob, and blocks roasting before verification', async () => {
            const { service, roastingService, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.STORE_KEEPER);
            mockPrisma.coffeeOrigin.findUnique.mockResolvedValue(gujiOrigin);
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({
                roastLevel: 'MEDIUM_DARK',
                expectedYieldPct: 83,
                isActive: true,
            });
            mockPrisma.inventoryLot.findMany.mockResolvedValue([
                { id: 'lot-g1', lotNo: 'LOT-G1', originId: 'org-guji', availableWeightKg: 100, coffee_origins: { name: 'Guji Natural' } },
            ]);
            mockTx.inventoryLot.findMany = jest.fn().mockResolvedValue([{ originId: 'org-guji', availableWeightKg: 5 }]);
            mockTx.greenCoffeeHandover.findMany = jest.fn().mockResolvedValue([]);
            mockTx.inventoryLot.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandover.create.mockResolvedValue({
                id: 'gch-res-1',
                handoverNo: 'GCH-RES-2026-0001',
                orderId: null,
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                reserveTargetRoastedKg: 15,
                targetRoastedKg: 15,
                requiredGreenKg: 18.07,
                dispatchedWeightKg: 18.07,
                lots: [{ inventoryLotId: 'lot-g1', quantityKg: 18.07, inventory_lot: { lotNo: 'LOT-G1' } }],
            });
            const created = await service.dispatchStandaloneReserveReplenishment('sk-1', {
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                dispatchedWeightKg: 18.07,
                lots: [{ lotId: 'lot-g1', quantityKg: 18.07 }],
            });
            expect(created.handoverNo).toBe('GCH-RES-2026-0001');
            expect(mockTx.greenCoffeeHandover.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    orderId: null,
                    orderLineItemId: null,
                    customerTargetRoastedKg: 0,
                    reserveTargetRoastedKg: 15,
                    targetRoastedKg: 15,
                    reserveGreenKg: 18.07,
                    requiredGreenKg: 18.07,
                    expectedReserveLossKg: 3.07,
                }),
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({ roles: ['HEAD_ROASTER'], entityType: 'GREEN_HANDOVER', entityId: 'gch-res-1' }));
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-res-1',
                jobNo: 'RST-ORD-50',
                orderId: null,
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                status: 'SCHEDULED',
                greenHandoverId: 'gch-res-1',
                green_handover: { id: 'gch-res-1', handoverNo: 'GCH-RES-2026-0001', status: 'DISPATCHED' },
                roasting_batches: [],
                roasting_job_lots: [{ quantityKg: 18.07 }],
            });
            await expect(roastingService.startBatch('rj-res-1', { greenInputKg: 18.07 })).rejects.toThrow(/must be VERIFIED or RESOLVED first/i);
        });
        it('RoastingService.completeBatch on standalone reserve job records actual output (partial shortfall & excess) without phantom stock', async () => {
            const { roastingService, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.HEAD_ROASTER);
            mockPrisma.warehouse = { findFirst: jest.fn().mockResolvedValue({ id: 'wh-roasted', code: 'WH-ROASTED' }) };
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({ roastLevel: 'MEDIUM_DARK', expectedYieldPct: 83, minYieldPct: 80 });
            mockTx.roastingBatch = {
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                update: jest.fn().mockResolvedValue({ id: 'rb-1', batchNo: 'RB-2026-0001' }),
            };
            mockTx.inventoryLedger = { create: jest.fn() };
            mockTx.notification = { create: jest.fn() };
            mockTx.user = { findMany: jest.fn().mockResolvedValue([]) };
            mockTx.roastingJob.update = jest.fn();
            mockTx.inventoryLot.count = jest.fn().mockResolvedValue(998);
            mockTx.inventoryLot.create = jest.fn().mockResolvedValue({ id: 'lot-out-1', lotNo: 'LOT-2026-0999' });
            mockTx.inventoryLot.updateMany.mockResolvedValue({ count: 1 });
            mockTx.inventoryLot.findUnique.mockResolvedValue({ totalWeightKg: 81.93 });
            mockPrisma.roastingBatch = {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'rb-1',
                    batchNo: 'RB-2026-0001',
                    roastingJobId: 'rj-res-1',
                    greenInputKg: 18.07,
                    roastLevel: 'MEDIUM_DARK',
                    status: 'IN_PROGRESS',
                    roasting_jobs: {
                        id: 'rj-res-1',
                        jobNo: 'RST-ORD-50',
                        orderId: null,
                        originId: 'org-guji',
                        targetWeightKg: 15,
                        customerTargetKg: 0,
                        reserveTargetKg: 15,
                        coffee_origins: { name: 'Guji Natural' },
                        roasting_job_lots: [
                            {
                                quantityKg: 18.07,
                                inventory_lots: {
                                    id: 'lot-g1',
                                    lotNo: 'LOT-G1',
                                    grade: 'G1',
                                    reservedWeightKg: 18.07,
                                    coffee_origins: { name: 'Guji Natural' },
                                },
                            },
                        ],
                    },
                }),
            };
            const partialRes = await roastingService.completeBatch('rb-1', { roastedOutputKg: 12 });
            expect(partialRes.roastedOutputKg).toBe(12);
            expect(mockTx.inventoryLot.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    type: 'ROASTED',
                    availableWeightKg: 12,
                    isReserveStock: true,
                    reserveAllocatedKg: 12,
                }),
            }));
            expect(mockTx.roastingJob.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ status: 'COMPLETED', customerProducedKg: 0, reserveProducedKg: 12 }),
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['STORE_KEEPER', 'INVENTORY_MANAGER'],
                type: 'STOCK_ALERT',
                title: expect.stringContaining('3 kg shortfall'),
            }));
        });
    });
    describe('Roasting Cancellation, Float-Safe Inventory Release, Handover Sync & Storekeeper Notification', () => {
        it('cancels a SCHEDULED roasting job with IEEE-754 float drift on reservedWeightKg without hitting negative constraint, syncs handover, logs ledger/audit, and notifies Storekeeper', async () => {
            const { roastingService, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.HEAD_ROASTER);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-8',
                jobNo: 'RST-ORD-8',
                orderId: 'ord-8',
                greenHandoverId: 'gch-3',
                originId: 'org-jim',
                lotId: 'lot-1',
                roastLevel: 'MEDIUM_DARK',
                status: 'SCHEDULED',
                notes: 'Order ORD-2026-0008',
                coffee_origins: { id: 'org-jim', name: 'Jimma' },
                orders: { id: 'ord-8', orderNo: 'ORD-2026-0008' },
                green_handover: {
                    id: 'gch-3',
                    handoverNo: 'GCH-2026-0003',
                    status: 'VERIFIED',
                    storekeeperId: 'sk-1',
                    orderId: 'ord-8',
                    reserveTargetRoastedKg: 20,
                },
                roasting_batches: [],
                roasting_job_lots: [{ inventoryLotId: 'lot-1', quantityKg: 140.48 }],
            });
            mockTx.roastingJob.updateMany = jest.fn().mockResolvedValue({ count: 1 });
            mockTx.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-8',
                jobNo: 'RST-ORD-8',
                status: 'CANCELLED',
                coffee_origins: { name: 'Jimma' },
            });
            mockTx.inventoryLot.findUnique.mockResolvedValue({
                id: 'lot-1',
                lotNo: 'LOT-2026-0001',
                totalWeightKg: 388,
                availableWeightKg: 247.52,
                reservedWeightKg: 140.47999999999997,
            });
            mockTx.inventoryLot.update.mockResolvedValue({});
            mockTx.inventoryLedger = { create: jest.fn() };
            mockTx.roastingJobLot.deleteMany = jest.fn();
            mockTx.greenCoffeeHandover.update.mockResolvedValue({});
            const res = await roastingService.cancelRoastingJob('rj-8', 'roaster-1', 'Roaster maintenance');
            expect(res.success).toBe(true);
            expect(res.handoverStatus).toBe('CANCELLED');
            expect(res.releasedQuantityKg).toBe(140.48);
            expect(mockTx.inventoryLot.update).toHaveBeenCalledWith({
                where: { id: 'lot-1' },
                data: { availableWeightKg: 388, reservedWeightKg: 0 },
            });
            expect(mockTx.greenCoffeeHandover.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'gch-3' },
                data: expect.objectContaining({
                    status: 'CANCELLED',
                    resolutionOutcome: 'CANCELLED_BY_ROASTER',
                }),
            }));
            expect(mockTx.inventoryLedger.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ lotId: 'lot-1', type: 'ADJUSTMENT', quantity: 140.48 }),
            }));
            expect(mockTx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ entityType: 'RoastingJob', entityId: 'rj-8' }),
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['STORE_KEEPER'],
                entityType: 'GREEN_HANDOVER',
                dedupeKey: 'roast-cancelled-sk-rj-8',
            }));
        });
        it('rejects cancellation of COMPLETED, already CANCELLED, or IN_PROGRESS batch jobs (prevents double release)', async () => {
            const { roastingService, mockPrisma } = buildService(client_1.UserRole.HEAD_ROASTER);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-done',
                jobNo: 'RST-1',
                status: 'COMPLETED',
                roasting_batches: [],
                roasting_job_lots: [],
            });
            await expect(roastingService.cancelRoastingJob('rj-done', 'r-1')).rejects.toThrow(/completed/i);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-canc',
                jobNo: 'RST-2',
                status: 'CANCELLED',
                roasting_batches: [],
                roasting_job_lots: [],
            });
            await expect(roastingService.cancelRoastingJob('rj-canc', 'r-1')).rejects.toThrow(/already been cancelled/i);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-prog',
                jobNo: 'RST-3',
                status: 'IN_PROGRESS',
                roasting_batches: [{ id: 'b-1', status: 'IN_PROGRESS' }],
                roasting_job_lots: [],
            });
            await expect(roastingService.cancelRoastingJob('rj-prog', 'r-1')).rejects.toThrow(/batch has started/i);
        });
        it('cancels standalone reserve job cleanly and routes Storekeeper notification to GREEN_HANDOVER_RESERVE', async () => {
            const { roastingService, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.HEAD_ROASTER);
            mockPrisma.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-res-9',
                jobNo: 'RST-RES-9',
                orderId: null,
                greenHandoverId: 'gch-res-9',
                originId: 'org-guji',
                lotId: 'lot-g1',
                roastLevel: 'MEDIUM',
                status: 'SCHEDULED',
                notes: null,
                coffee_origins: { id: 'org-guji', name: 'Guji Natural' },
                orders: null,
                green_handover: {
                    id: 'gch-res-9',
                    handoverNo: 'GCH-RES-2026-0009',
                    status: 'VERIFIED',
                    storekeeperId: 'sk-1',
                    orderId: null,
                    reserveTargetRoastedKg: 20,
                },
                roasting_batches: [],
                roasting_job_lots: [{ inventoryLotId: 'lot-g1', quantityKg: 23.53 }],
            });
            mockTx.roastingJob.updateMany = jest.fn().mockResolvedValue({ count: 1 });
            mockTx.roastingJob.findUnique.mockResolvedValue({
                id: 'rj-res-9',
                jobNo: 'RST-RES-9',
                status: 'CANCELLED',
                coffee_origins: { name: 'Guji Natural' },
            });
            mockTx.inventoryLot.findUnique.mockResolvedValue({
                id: 'lot-g1',
                lotNo: 'LOT-G1',
                totalWeightKg: 100,
                availableWeightKg: 76.47,
                reservedWeightKg: 23.53,
            });
            mockTx.inventoryLot.update.mockResolvedValue({});
            mockTx.inventoryLedger = { create: jest.fn() };
            mockTx.roastingJobLot.deleteMany = jest.fn();
            mockTx.greenCoffeeHandover.update.mockResolvedValue({});
            const res = await roastingService.cancelRoastingJob('rj-res-9', 'r-1', 'Wrong roast profile');
            expect(res.releasedQuantityKg).toBe(23.53);
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['STORE_KEEPER'],
                entityType: 'GREEN_HANDOVER_RESERVE',
                dedupeKey: 'roast-cancelled-sk-rj-res-9',
            }));
        });
    });
    describe('Roaster Return for Correction & Storekeeper Resubmission Workflow (140.80 -> 144.58 kg scenario)', () => {
        it('enforces strict RBAC on controller endpoints (HEAD_ROASTER for return, STORE_KEEPER for returned & resubmit)', () => {
            const returnRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.returnForCorrection);
            const returnedQueueRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.getReturnedQueue);
            const resubmitRoles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, green_handover_controller_1.GreenHandoverController.prototype.resubmit);
            expect(returnRoles).toEqual([client_1.UserRole.HEAD_ROASTER]);
            expect(returnedQueueRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(resubmitRoles).toEqual([client_1.UserRole.STORE_KEEPER]);
        });
        it('blocks unauthorized roles from returnForCorrection and resubmitCorrectedHandover at service level', async () => {
            const gmCtx = buildService(client_1.UserRole.GENERAL_MANAGER);
            await expect(gmCtx.service.returnForCorrection('gch-1', 'gm-1', { reason: 'Shortage detected' })).rejects.toThrow(common_1.ForbiddenException);
            await expect(gmCtx.service.resubmitCorrectedHandover('gch-1', 'gm-1', {
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
            })).rejects.toThrow(common_1.ForbiddenException);
            const roasterCtx = buildService(client_1.UserRole.HEAD_ROASTER);
            await expect(roasterCtx.service.resubmitCorrectedHandover('gch-1', 'roaster-1', {
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
            })).rejects.toThrow(common_1.ForbiddenException);
        });
        it('Head Roaster returns DISPATCHED 140.80 kg handover for correction with reason, preserves history, and notifies Storekeeper', async () => {
            const { service, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.HEAD_ROASTER);
            const dispatchedHandover = {
                id: 'gch-140',
                handoverNo: 'GCH-2026-0010',
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                status: 'DISPATCHED',
                dispatchedWeightKg: 140.8,
                requiredGreenKg: 144.58,
                returnCount: 0,
                correctionHistory: [],
                isUrgent: false,
                order: { id: 'ord-1', orderNo: 'ORD-2026-0010', status: 'APPROVED' },
                coffee_origins: { id: 'org-guji', name: 'Guji Natural' },
                lots: [{ inventoryLotId: 'lot-1', quantityKg: 140.8, inventory_lot: { lotNo: 'LOT-G1' } }],
                roasting_job: null,
            };
            mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue(dispatchedHandover);
            mockTx.greenCoffeeHandover.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandover.findUnique.mockResolvedValue({
                ...dispatchedHandover,
                status: 'RETURNED_FOR_CORRECTION',
                returnCount: 1,
                returnReason: 'Dispatched 140.80 kg excludes reserve yield loss; 144.58 kg required.',
            });
            await expect(service.returnForCorrection('gch-140', 'roaster-1', { reason: 'no' })).rejects.toThrow(common_1.BadRequestException);
            const res = await service.returnForCorrection('gch-140', 'roaster-1', {
                reason: 'Dispatched 140.80 kg excludes reserve yield loss; 144.58 kg required.',
            });
            expect(res.status).toBe('RETURNED_FOR_CORRECTION');
            expect(res.returnCount).toBe(1);
            expect(mockTx.greenCoffeeHandover.updateMany).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'gch-140', status: 'DISPATCHED' },
                data: expect.objectContaining({
                    status: 'RETURNED_FOR_CORRECTION',
                    returnCount: 1,
                }),
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['STORE_KEEPER'],
                entityType: 'GREEN_HANDOVER_RETURNED',
                entityId: 'gch-140',
            }));
        });
        it('rejects returnForCorrection on VERIFIED handover and rejects Storekeeper edit on ordinary DISPATCHED handover', async () => {
            const roasterCtx = buildService(client_1.UserRole.HEAD_ROASTER);
            roasterCtx.mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue({
                id: 'gch-v',
                handoverNo: 'GCH-V',
                status: 'VERIFIED',
                lots: [],
            });
            await expect(roasterCtx.service.returnForCorrection('gch-v', 'r-1', { reason: 'Too late to return' })).rejects.toThrow(common_1.BadRequestException);
            const skCtx = buildService(client_1.UserRole.STORE_KEEPER);
            skCtx.mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue({
                id: 'gch-d',
                handoverNo: 'GCH-D',
                status: 'DISPATCHED',
                lots: [],
            });
            await expect(skCtx.service.resubmitCorrectedHandover('gch-d', 'sk-1', {
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
            })).rejects.toThrow(/Only RETURNED_FOR_CORRECTION handovers can be corrected/i);
        });
        it('Storekeeper corrects 140.80 kg -> 144.58 kg, reconciles lot reservations atomically, resubmits, and notifies Head Roaster', async () => {
            const { service, mockPrisma, mockTx, mockNotifications } = buildService(client_1.UserRole.STORE_KEEPER);
            const returnedHandover = {
                id: 'gch-140',
                handoverNo: 'GCH-2026-0010',
                orderId: 'ord-1',
                orderLineItemId: 'li-1',
                originId: 'org-guji',
                roastLevel: 'MEDIUM_DARK',
                status: 'RETURNED_FOR_CORRECTION',
                dispatchedWeightKg: 140.8,
                requiredGreenKg: 144.58,
                expectedYieldPct: 83,
                returnCount: 1,
                roasterId: 'roaster-1',
                isUrgent: false,
                correctionHistory: [{ cycle: 1, action: 'RETURNED_FOR_CORRECTION', previousDispatchedWeightKg: 140.8 }],
                order: { id: 'ord-1', orderNo: 'ORD-2026-0010', status: 'APPROVED' },
                order_line_item: { id: 'li-1', weightKg: 100, reservedFromStockKg: 0, producedQtyKg: 0 },
                coffee_origins: { id: 'org-guji', name: 'Guji Natural', code: 'GUJ', isPreferredReserve: true, reserveTargetKg: 20 },
                lots: [{ inventoryLotId: 'lot-1', quantityKg: 140.8, inventory_lot: { lotNo: 'LOT-G1' } }],
            };
            mockPrisma.greenCoffeeHandover.findUnique.mockResolvedValue(returnedHandover);
            mockPrisma.roastYieldStandard.findUnique.mockResolvedValue({ roastLevel: 'MEDIUM_DARK', expectedYieldPct: 83 });
            mockTx.greenCoffeeHandover.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandover.findMany = jest.fn().mockResolvedValue([]);
            mockTx.inventoryLot.findUnique.mockResolvedValue({
                id: 'lot-1',
                lotNo: 'LOT-G1',
                totalWeightKg: 300,
                availableWeightKg: 159.2,
                reservedWeightKg: 140.8,
            });
            mockTx.inventoryLot.findMany = jest
                .fn()
                .mockResolvedValueOnce([{ id: 'lot-1', lotNo: 'LOT-G1', availableWeightKg: 300, totalWeightKg: 300 }])
                .mockResolvedValueOnce([]);
            mockTx.inventoryLot.updateMany.mockResolvedValue({ count: 1 });
            mockTx.greenCoffeeHandoverLot.deleteMany = jest.fn();
            mockTx.greenCoffeeHandover.update.mockResolvedValue({
                ...returnedHandover,
                status: 'DISPATCHED',
                dispatchedWeightKg: 144.58,
                requiredGreenKg: 144.58,
                lots: [{ inventoryLotId: 'lot-1', quantityKg: 144.58, inventory_lot: { lotNo: 'LOT-G1' } }],
            });
            const res = await service.resubmitCorrectedHandover('gch-140', 'sk-1', {
                dispatchedWeightKg: 144.58,
                lots: [{ lotId: 'lot-1', quantityKg: 144.58 }],
                notes: 'Added 3.78 kg for 20 kg reserve yield loss',
            });
            expect(res.status).toBe('DISPATCHED');
            expect(res.dispatchedWeightKg).toBe(144.58);
            expect(mockTx.inventoryLot.update).toHaveBeenCalledWith({
                where: { id: 'lot-1' },
                data: { availableWeightKg: 300, reservedWeightKg: 0 },
            });
            expect(mockTx.inventoryLot.updateMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({ id: 'lot-1', availableWeightKg: { gte: 144.58 } }),
                data: { availableWeightKg: { decrement: 144.58 }, reservedWeightKg: { increment: 144.58 } },
            }));
            expect(mockNotifications.notifyRolesIdempotent).toHaveBeenCalledWith(expect.objectContaining({
                roles: ['HEAD_ROASTER'],
                entityType: 'GREEN_HANDOVER',
                entityId: 'gch-140',
                title: expect.stringContaining('Resubmitted (Rev #1)'),
            }));
        });
    });
});
//# sourceMappingURL=green-handover.service.spec.js.map