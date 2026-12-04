"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const reporting_service_1 = require("./reporting.service");
describe('ReportingService', () => {
    const mockPrisma = {
        withRetry: jest.fn((fn) => fn()),
        order: {
            findMany: jest.fn(),
        },
        inventoryLot: {
            findMany: jest.fn(),
        },
        qualityInspection: {
            findMany: jest.fn(),
        },
        paymentTransaction: {
            findMany: jest.fn(),
        },
        expenseRecord: {
            findMany: jest.fn(),
        },
        customerReceivable: {
            findMany: jest.fn(),
        },
        roastingJob: {
            findMany: jest.fn(),
        },
    };
    let service;
    beforeEach(() => {
        jest.clearAllMocks();
        service = new reporting_service_1.ReportingService(mockPrisma);
    });
    it('aggregates sales analytics using Prisma snake_case relations (customers, order_line_items, coffee_origins)', async () => {
        mockPrisma.order.findMany.mockResolvedValue([
            {
                status: 'DELIVERED',
                totalAmount: 15000,
                customers: { name: 'Blue Nile Cafe' },
                order_line_items: [
                    { lineTotal: 10000, coffee_origins: { name: 'Yirgacheffe' } },
                    { lineTotal: 5000, coffee_origins: { name: 'Guji Natural' } },
                ],
            },
            {
                status: 'CANCELLED',
                totalAmount: 4000,
                customers: { name: 'Canceled Buyer' },
                order_line_items: [{ lineTotal: 4000, coffee_origins: { name: 'Sidamo' } }],
            },
        ]);
        const res = await service.getSalesAnalytics({});
        expect(res.totalOrders).toBe(2);
        expect(res.totalRevenue).toBe(15000);
        expect(res.topCustomers).toEqual([{ name: 'Blue Nile Cafe', total: 15000 }]);
        expect(res.topOrigins).toEqual([
            { name: 'Yirgacheffe', total: 10000 },
            { name: 'Guji Natural', total: 5000 },
        ]);
    });
    it('computes inventory stock totals using totalWeightKg, reservedWeightKg, and availableWeightKg without double-subtracting', async () => {
        mockPrisma.inventoryLot.findMany.mockResolvedValue([
            {
                lotNo: 'LOT-1',
                totalWeightKg: 500,
                reservedWeightKg: 120,
                availableWeightKg: 380,
                grade: 'GRADE_1',
                coffee_origins: { name: 'Guji' },
                warehouses: { name: 'Addis Main' },
            },
            {
                lotNo: 'LOT-2',
                totalWeightKg: 80,
                reservedWeightKg: 0,
                availableWeightKg: 80,
                grade: 'SPECIALTY',
                coffee_origins: { name: 'Yirgacheffe' },
                warehouses: { name: 'Bole Store' },
            },
        ]);
        const res = await service.getInventoryAnalytics();
        expect(res.totalStockKg).toBe(580);
        expect(res.reservedKg).toBe(120);
        expect(res.availableKg).toBe(460);
        expect(res.lowStockCount).toBe(1);
        expect(res.stockByWarehouse).toEqual({ 'Addis Main': 380, 'Bole Store': 80 });
    });
    it('exports financial report CSV and rejects unsupported report types', async () => {
        const csv = await service.exportReportCsv('financial', {
            totalRevenue: 120000,
            totalCollected: 95000,
            totalExpenses: 40000,
            netProfit: 80000,
            profitMargin: '66.67',
            collectionRate: '79.17',
            paymentStatus: { paid: 4, unpaid: 2, overdue: 1 },
        });
        expect(csv).toContain('"Total Revenue (ETB)","120000"');
        expect(csv).toContain('"Net Profit (ETB)","80000"');
        await expect(service.exportReportCsv('unknown-type')).rejects.toThrow(common_1.BadRequestException);
    });
});
//# sourceMappingURL=reporting.service.spec.js.map