"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const payments_service_1 = require("./payments.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
describe('PaymentsService - Production Unit Tests', () => {
    let service;
    let mockPrismaService;
    beforeEach(async () => {
        mockPrismaService = {
            customerReceivable: {
                findUnique: jest.fn(),
                findMany: jest.fn(),
                count: jest.fn(),
                update: jest.fn(),
                create: jest.fn(),
            },
            supplierPayable: {
                findUnique: jest.fn(),
                findMany: jest.fn(),
                count: jest.fn(),
                update: jest.fn(),
                create: jest.fn(),
            },
            paymentTransaction: {
                findUnique: jest.fn(),
                findMany: jest.fn(),
                count: jest.fn(),
                create: jest.fn(),
            },
            supplierPayment: {
                findUnique: jest.fn(),
                findMany: jest.fn(),
                count: jest.fn(),
                create: jest.fn(),
            },
            bankAccount: {
                findUnique: jest.fn(),
                findMany: jest.fn(),
                update: jest.fn(),
            },
            bankTransaction: {
                findUnique: jest.fn(),
                count: jest.fn(),
                create: jest.fn(),
            },
            order: {
                findMany: jest.fn(),
            },
            expenseRecord: {
                findMany: jest.fn(),
            },
            $transaction: jest.fn((callback) => {
                return callback(mockPrismaService);
            }),
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                payments_service_1.PaymentsService,
                { provide: prisma_service_1.PrismaService, useValue: mockPrismaService },
            ],
        }).compile();
        service = module.get(payments_service_1.PaymentsService);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('1. Accounts Receivable & Customer Payments', () => {
        it('should record a full customer payment, mark invoice PAID, and credit bank account', async () => {
            const mockReceivable = {
                id: 'rec-1',
                invoiceNo: 'INV-2026-0001',
                customerId: 'cust-1',
                totalAmount: 11500.0,
                paidAmount: 0.0,
                balance: 11500.0,
                status: client_1.PaymentStatus.UNPAID,
                customers: { name: 'Hilton Hotel Addis' },
            };
            const mockBankAccount = {
                id: 'bank-1',
                accountName: 'Operating Account',
                bankName: 'Commercial Bank of Ethiopia',
                balance: 50000.0,
                isActive: true,
            };
            mockPrismaService.customerReceivable.findUnique.mockResolvedValue(mockReceivable);
            mockPrismaService.bankAccount.findUnique.mockResolvedValue(mockBankAccount);
            mockPrismaService.bankTransaction.count.mockResolvedValue(5);
            mockPrismaService.bankTransaction.findUnique.mockResolvedValue(null);
            mockPrismaService.bankTransaction.create.mockResolvedValue({ id: 'btx-1' });
            mockPrismaService.bankAccount.update.mockResolvedValue({ ...mockBankAccount, balance: 61500.0 });
            mockPrismaService.paymentTransaction.count.mockResolvedValue(2);
            mockPrismaService.paymentTransaction.findUnique.mockResolvedValue(null);
            mockPrismaService.customerReceivable.update.mockResolvedValue({
                ...mockReceivable,
                paidAmount: 11500.0,
                balance: 0.0,
                status: client_1.PaymentStatus.PAID,
            });
            mockPrismaService.paymentTransaction.create.mockResolvedValue({
                id: 'pay-txn-1',
                paymentNo: 'PAY-2026-0003',
                amount: 11500.0,
            });
            const result = await service.recordPayment('rec-1', 11500.0, 'BANK_TRANSFER', 'TX-CBE-999', 'bank-1', 'user-accountant');
            expect(mockPrismaService.customerReceivable.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'rec-1' },
                data: expect.objectContaining({
                    paidAmount: 11500.0,
                    balance: 0,
                    status: client_1.PaymentStatus.PAID,
                }),
            }));
            expect(mockPrismaService.bankAccount.update).toHaveBeenCalledWith({
                where: { id: 'bank-1' },
                data: { balance: 61500.0 },
            });
            expect(mockPrismaService.bankTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    type: 'DEPOSIT',
                    amount: 11500.0,
                    balanceAfter: 61500.0,
                }),
            }));
            expect(result.amount).toBe(11500.0);
        });
        it('should record partial customer payment and set status to PARTIAL', async () => {
            const mockReceivable = {
                id: 'rec-1',
                invoiceNo: 'INV-2026-0001',
                customerId: 'cust-1',
                totalAmount: 20000.0,
                paidAmount: 0.0,
                balance: 20000.0,
                status: client_1.PaymentStatus.UNPAID,
                customers: { name: 'Bole Coffee Roastery' },
            };
            mockPrismaService.customerReceivable.findUnique.mockResolvedValue(mockReceivable);
            mockPrismaService.paymentTransaction.count.mockResolvedValue(0);
            mockPrismaService.paymentTransaction.findUnique.mockResolvedValue(null);
            mockPrismaService.customerReceivable.update.mockResolvedValue({
                ...mockReceivable,
                paidAmount: 8000.0,
                balance: 12000.0,
                status: client_1.PaymentStatus.PARTIAL,
            });
            mockPrismaService.paymentTransaction.create.mockResolvedValue({
                id: 'pay-txn-2',
                amount: 8000.0,
            });
            await service.recordPayment('rec-1', 8000.0, 'CHECK', 'CHK-123', undefined, 'user-accountant');
            expect(mockPrismaService.customerReceivable.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    paidAmount: 8000.0,
                    balance: 12000.0,
                    status: client_1.PaymentStatus.PARTIAL,
                }),
            }));
        });
        it('should reject payment exceeding outstanding receivable balance', async () => {
            const mockReceivable = {
                id: 'rec-1',
                totalAmount: 5000.0,
                paidAmount: 2000.0,
                balance: 3000.0,
                status: client_1.PaymentStatus.PARTIAL,
                customers: { name: 'Addis Cafe' },
            };
            mockPrismaService.customerReceivable.findUnique.mockResolvedValue(mockReceivable);
            await expect(service.recordPayment('rec-1', 4000.0, 'CASH', undefined, undefined, 'user-accountant')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject payment if invoice is already fully PAID', async () => {
            const mockReceivable = {
                id: 'rec-1',
                balance: 0.0,
                status: client_1.PaymentStatus.PAID,
                customers: { name: 'Addis Cafe' },
            };
            mockPrismaService.customerReceivable.findUnique.mockResolvedValue(mockReceivable);
            await expect(service.recordPayment('rec-1', 500.0, 'BANK_TRANSFER', undefined, undefined, 'user-accountant')).rejects.toThrow(common_1.BadRequestException);
        });
    });
    describe('2. Accounts Payable & Supplier Payments', () => {
        it('should record full supplier payment, mark payable PAID, and debit company bank account', async () => {
            const mockPayable = {
                id: 'pay-1',
                payableNo: 'PAYABLE-2026-0001',
                supplierId: 'sup-1',
                totalAmount: 45000.0,
                paidAmount: 0.0,
                balance: 45000.0,
                status: client_1.PaymentStatus.UNPAID,
                suppliers: { id: 'sup-1', name: 'Yirgacheffe Coffee Union', supplierId: 'SUP-001' },
            };
            const mockBankAccount = {
                id: 'bank-1',
                accountName: 'Primary Treasury Account',
                bankName: 'Dashen Bank',
                balance: 100000.0,
                isActive: true,
            };
            mockPrismaService.supplierPayable.findUnique.mockResolvedValue(mockPayable);
            mockPrismaService.bankAccount.findUnique.mockResolvedValue(mockBankAccount);
            mockPrismaService.bankTransaction.count.mockResolvedValue(10);
            mockPrismaService.bankTransaction.findUnique.mockResolvedValue(null);
            mockPrismaService.bankTransaction.create.mockResolvedValue({ id: 'btx-w1' });
            mockPrismaService.bankAccount.update.mockResolvedValue({ ...mockBankAccount, balance: 55000.0 });
            mockPrismaService.supplierPayment.count.mockResolvedValue(0);
            mockPrismaService.supplierPayment.findUnique.mockResolvedValue(null);
            mockPrismaService.supplierPayable.update.mockResolvedValue({
                ...mockPayable,
                paidAmount: 45000.0,
                balance: 0.0,
                status: client_1.PaymentStatus.PAID,
            });
            mockPrismaService.supplierPayment.create.mockResolvedValue({
                id: 'spay-1',
                paymentNo: 'SPAY-2026-0001',
                amount: 45000.0,
            });
            const result = await service.recordSupplierPayment('pay-1', 45000.0, 'BANK_TRANSFER', 'TX-DASHEN-444', 'bank-1', 'user-accountant', 'Disbursed per Storekeeper accepted GRN');
            expect(mockPrismaService.supplierPayable.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'pay-1' },
                data: expect.objectContaining({
                    paidAmount: 45000.0,
                    balance: 0,
                    status: client_1.PaymentStatus.PAID,
                }),
            }));
            expect(mockPrismaService.bankAccount.update).toHaveBeenCalledWith({
                where: { id: 'bank-1' },
                data: { balance: 55000.0 },
            });
            expect(mockPrismaService.bankTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    type: 'WITHDRAWAL',
                    amount: 45000.0,
                    balanceAfter: 55000.0,
                }),
            }));
            expect(result.amount).toBe(45000.0);
        });
        it('should reject supplier payment if bank account has insufficient balance (overdraft guard)', async () => {
            const mockPayable = {
                id: 'pay-1',
                totalAmount: 80000.0,
                paidAmount: 0.0,
                balance: 80000.0,
                status: client_1.PaymentStatus.UNPAID,
                suppliers: { name: 'Sidama Coffee Farmers' },
            };
            const mockBankAccount = {
                id: 'bank-1',
                accountName: 'Operating Account',
                balance: 30000.0,
                isActive: true,
            };
            mockPrismaService.supplierPayable.findUnique.mockResolvedValue(mockPayable);
            mockPrismaService.bankAccount.findUnique.mockResolvedValue(mockBankAccount);
            await expect(service.recordSupplierPayment('pay-1', 80000.0, 'BANK_TRANSFER', undefined, 'bank-1', 'user-accountant')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject supplier payment exceeding remaining payable obligation', async () => {
            const mockPayable = {
                id: 'pay-1',
                totalAmount: 20000.0,
                paidAmount: 15000.0,
                balance: 5000.0,
                status: client_1.PaymentStatus.PARTIAL,
                suppliers: { name: 'Kaffa Forest Cooperatives' },
            };
            mockPrismaService.supplierPayable.findUnique.mockResolvedValue(mockPayable);
            await expect(service.recordSupplierPayment('pay-1', 6000.0, 'BANK_TRANSFER', undefined, undefined, 'user-accountant')).rejects.toThrow(common_1.BadRequestException);
        });
    });
    describe('3. Finance Dashboard & Authoritative 15% VAT Breakdown', () => {
        it('should compute authoritative 15% VAT and financial summaries', async () => {
            mockPrismaService.order.findMany.mockResolvedValue([
                { totalAmount: 115000.0, subtotal: 100000.0, taxAmount: 15000.0, status: 'DELIVERED' },
                { totalAmount: 57500.0, subtotal: 50000.0, taxAmount: 7500.0, status: 'CONFIRMED' },
            ]);
            mockPrismaService.customerReceivable.findMany.mockResolvedValue([
                { totalAmount: 115000.0, paidAmount: 60000.0, balance: 55000.0, status: client_1.PaymentStatus.PARTIAL, dueDate: new Date(Date.now() + 86400000) },
            ]);
            mockPrismaService.supplierPayable.findMany.mockResolvedValue([
                { totalAmount: 80000.0, paidAmount: 30000.0, balance: 50000.0, status: client_1.PaymentStatus.PARTIAL, dueDate: new Date(Date.now() - 86400000) },
            ]);
            mockPrismaService.bankAccount.findMany.mockResolvedValue([
                { id: 'b1', accountName: 'CBE Main', bankName: 'CBE', balance: 250000.0, isActive: true, bank_transactions: [] },
            ]);
            mockPrismaService.expenseRecord.findMany.mockResolvedValue([
                { amount: 12000.0, paidAt: new Date(), status: 'APPROVED' },
            ]);
            mockPrismaService.paymentTransaction.findMany.mockResolvedValue([]);
            mockPrismaService.supplierPayment.findMany.mockResolvedValue([]);
            const dashboard = await service.getFinanceDashboard();
            expect(dashboard.commercial.deliveredRevenue).toBe(115000.0);
            expect(dashboard.commercial.totalVatCollected).toBe(15000.0);
            expect(dashboard.commercial.netDeliveredRevenue).toBe(100000.0);
            expect(dashboard.receivables.totalInvoiced).toBe(115000.0);
            expect(dashboard.receivables.totalCollected).toBe(60000.0);
            expect(dashboard.receivables.outstanding).toBe(55000.0);
            expect(dashboard.payables.totalObligations).toBe(80000.0);
            expect(dashboard.payables.outstanding).toBe(50000.0);
            expect(dashboard.payables.overdueCount).toBe(1);
            expect(dashboard.treasury.totalCashBalance).toBe(250000.0);
        });
    });
});
//# sourceMappingURL=payments.service.spec.js.map