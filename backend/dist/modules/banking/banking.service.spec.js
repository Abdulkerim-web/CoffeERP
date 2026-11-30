"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const banking_service_1 = require("./banking.service");
describe('BankingService Transaction Direction & Guards', () => {
    let service;
    let mockPrisma;
    beforeEach(() => {
        mockPrisma = {
            bankAccount: {
                findUnique: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn(),
            },
            bankTransaction: {
                count: jest.fn().mockResolvedValue(0),
                findUnique: jest.fn().mockResolvedValue(null),
                create: jest.fn(),
            },
            $transaction: jest.fn(async (cb) => cb(mockPrisma)),
        };
        service = new banking_service_1.BankingService(mockPrisma);
    });
    it('increases bank balance for both CREDIT and DEPOSIT inflows', async () => {
        mockPrisma.bankAccount.findUnique
            .mockResolvedValueOnce({ id: 'cbe-1', isActive: true, balance: 1000000 })
            .mockResolvedValueOnce({ id: 'cbe-1', isActive: true, balance: 1025000 });
        mockPrisma.bankTransaction.create.mockResolvedValue({
            id: 'tx-1',
            type: 'DEPOSIT',
            amount: 25000,
            balanceAfter: 1025000,
        });
        const res = await service.addTransaction({ bankAccountId: 'cbe-1', type: 'CREDIT', amount: 25000, description: 'Customer receipt' }, 'mgr-1');
        expect(res.type).toBe('DEPOSIT');
        expect(res.balanceAfter).toBe(1025000);
        expect(mockPrisma.bankAccount.update).toHaveBeenCalledWith({
            where: { id: 'cbe-1' },
            data: { balance: { increment: 25000 } },
        });
    });
    it('decreases bank balance for DEBIT/WITHDRAWAL and blocks overdraft', async () => {
        mockPrisma.bankAccount.findUnique
            .mockResolvedValueOnce({ id: 'cbe-1', isActive: true, balance: 1000000 })
            .mockResolvedValueOnce({ id: 'cbe-1', isActive: true, balance: 990000 });
        mockPrisma.bankAccount.updateMany.mockResolvedValueOnce({ count: 1 });
        mockPrisma.bankTransaction.create.mockResolvedValue({
            id: 'tx-2',
            type: 'WITHDRAWAL',
            amount: 10000,
            balanceAfter: 990000,
        });
        const res = await service.addTransaction({ bankAccountId: 'cbe-1', type: 'DEBIT', amount: 10000, description: 'Supplier payout' }, 'mgr-1');
        expect(res.type).toBe('WITHDRAWAL');
        expect(res.balanceAfter).toBe(990000);
        mockPrisma.bankAccount.findUnique.mockResolvedValueOnce({ id: 'cbe-1', isActive: true, balance: 500 });
        mockPrisma.bankAccount.updateMany.mockResolvedValueOnce({ count: 0 });
        await expect(service.addTransaction({ bankAccountId: 'cbe-1', type: 'WITHDRAWAL', amount: 10000, description: 'Too large' }, 'mgr-1')).rejects.toThrow(common_1.BadRequestException);
    });
});
//# sourceMappingURL=banking.service.spec.js.map