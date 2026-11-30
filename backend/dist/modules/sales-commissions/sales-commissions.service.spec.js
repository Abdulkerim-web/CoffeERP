"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const sales_commissions_service_1 = require("./sales-commissions.service");
const commission_constants_1 = require("./commission.constants");
describe('SalesCommissionsService', () => {
    it('calculates 4% commission accurately without floating-point drift', () => {
        expect((0, commission_constants_1.calculateCommissionAmount)(25000)).toBe(1000);
        expect((0, commission_constants_1.calculateCommissionAmount)(40000)).toBe(1600);
        expect((0, commission_constants_1.calculateCommissionAmount)(60000)).toBe(2400);
        expect((0, commission_constants_1.calculateCommissionAmount)(12345.67)).toBe(493.83);
    });
    it('does not accrue commission for a direct customer (salesRepresentativeId = null)', async () => {
        const mockTx = {
            customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: null }) },
            salesCommission: { findUnique: jest.fn(), create: jest.fn() },
        };
        const service = new sales_commissions_service_1.SalesCommissionsService({});
        const res = await service.accrueCommissionForPaymentTx(mockTx, {
            id: 'pay-1',
            customerId: 'cust-1',
            receivableId: 'rec-1',
            amount: 10000,
            paymentDate: new Date(),
        });
        expect(res).toBeNull();
        expect(mockTx.salesCommission.create).not.toHaveBeenCalled();
    });
    it('is idempotent when called twice for the same paymentTransactionId', async () => {
        const existing = { id: 'com-1', commissionNo: 'COM-2026-0001' };
        const mockTx = {
            customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: 'rep-1' }) },
            salesCommission: {
                findUnique: jest.fn().mockResolvedValue(existing),
                create: jest.fn(),
            },
        };
        const service = new sales_commissions_service_1.SalesCommissionsService({});
        const res = await service.accrueCommissionForPaymentTx(mockTx, {
            id: 'pay-1',
            customerId: 'cust-1',
            receivableId: 'rec-1',
            amount: 40000,
            paymentDate: new Date(),
        });
        expect(res).toBe(existing);
        expect(mockTx.salesCommission.create).not.toHaveBeenCalled();
    });
    it('accrues exactly 4% commission for attributed customer payment', async () => {
        const mockTx = {
            customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: 'rep-1' }) },
            systemSetting: { findUnique: jest.fn().mockResolvedValue(null) },
            salesCommission: {
                findUnique: jest.fn().mockResolvedValue(null),
                count: jest.fn().mockResolvedValue(0),
                create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'com-1', ...data })),
            },
        };
        const service = new sales_commissions_service_1.SalesCommissionsService({});
        const res = await service.accrueCommissionForPaymentTx(mockTx, {
            id: 'pay-1',
            customerId: 'cust-1',
            receivableId: 'rec-1',
            amount: 40000,
            paymentDate: new Date('2026-11-29T00:00:00Z'),
        });
        expect(res.commissionAmount).toBe('1600.00');
        expect(res.outstandingAmount).toBe('1600.00');
        expect(res.status).toBe(client_1.CommissionStatus.UNPAID);
    });
    it('rejects commission overpayment', async () => {
        const mockTx = {
            salesRepresentative: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1', repCode: 'SR-001', fullName: 'Hana' }) },
            salesCommission: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'com-1', commissionNo: 'COM-2026-0001', commissionAmount: '1000.00', paidAmount: '0.00', outstandingAmount: '1000.00', status: client_1.CommissionStatus.UNPAID },
                ]),
            },
        };
        const mockPrisma = {
            $transaction: jest.fn((cb) => cb(mockTx)),
        };
        const service = new sales_commissions_service_1.SalesCommissionsService(mockPrisma);
        await expect(service.payCommission({
            salesRepresentativeId: 'rep-1',
            totalAmount: 1500,
            paymentMethod: 'BANK_TRANSFER',
        }, 'user-1')).rejects.toThrow(common_1.BadRequestException);
    });
});
//# sourceMappingURL=sales-commissions.service.spec.js.map