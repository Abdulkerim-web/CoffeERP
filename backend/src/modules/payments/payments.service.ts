import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { PaymentStatus, Prisma } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ═══════════════════════════════════════════════════════════
  //  1. ACCOUNTS RECEIVABLE (CUSTOMER INVOICES)
  // ═══════════════════════════════════════════════════════════

  async findAll(query: PaginationDto & { customerId?: string; status?: PaymentStatus }) {
    const { page = 1, limit = 20, search, customerId, status } = query as any;
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerReceivableWhereInput = {
      ...(customerId && { customerId }),
      ...(status && { status }),
      ...(search && {
        OR: [
          { invoiceNo: { contains: search, mode: 'insensitive' } },
          { customers: { name: { contains: search, mode: 'insensitive' } } },
          { orders: { orderNo: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.customerReceivable.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customers: { select: { id: true, name: true, customerId: true, phone: true } },
          orders: {
            select: {
              id: true,
              orderNo: true,
              deliveryDate: true,
              subtotal: true,
              taxAmount: true,
              totalAmount: true,
            },
          },
          payment_transactions: {
            orderBy: { createdAt: 'desc' },
            include: {
              bank_accounts: { select: { id: true, accountName: true, bankName: true } },
              users: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.customerReceivable.count({ where }),
    ]);

    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const receivable = await this.prisma.customerReceivable.findUnique({
      where: { id },
      include: {
        customers: true,
        orders: {
          include: {
            order_line_items: {
              include: {
                coffee_origins: true,
                package_sizes: true,
              },
            },
          },
        },
        payment_transactions: {
          include: {
            bank_accounts: true,
            users: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    if (!receivable) throw new NotFoundException(`Customer invoice '${id}' not found.`);
    return receivable;
  }

  /**
   * Authoritative Customer Payment Recording
   * Decrements AR balance, increments paid amount, updates status, and credits company bank account.
   */
  async recordPayment(
    receivableId: string,
    amount: number,
    method: string,
    reference: string | undefined,
    bankAccountId: string | undefined,
    recordedById: string,
  ) {
    if (!amount || amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    const receivable = await this.prisma.customerReceivable.findUnique({
      where: { id: receivableId },
      include: { customers: true },
    });
    if (!receivable) throw new NotFoundException(`Invoice '${receivableId}' not found.`);
    if (receivable.status === PaymentStatus.PAID) {
      throw new BadRequestException('Invoice is already fully settled and paid.');
    }
    if (amount > receivable.balance + 0.01) {
      throw new BadRequestException(
        `Payment amount (ETB ${amount.toLocaleString()}) exceeds outstanding balance (ETB ${receivable.balance.toLocaleString()}).`,
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        // 1. Credit company bank account if selected
        let bankTxId: string | null = null;
        if (bankAccountId) {
          const bankAccount = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
          if (!bankAccount || !bankAccount.isActive) {
            throw new BadRequestException('Selected company bank account is invalid or inactive.');
          }

          const newBalance = Number((bankAccount.balance + amount).toFixed(2));
          const countTx = await tx.bankTransaction.count();
          const currentYear = new Date().getFullYear();
          let nextTxNum = countTx + 1;
          let transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
            nextTxNum++;
            transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          }

          const bankTx = await tx.bankTransaction.create({
            data: {
              transactionNo,
              bankAccountId,
              type: 'DEPOSIT',
              amount,
              balanceAfter: newBalance,
              description: `Customer payment: ${receivable.customers.name} (Invoice ${receivable.invoiceNo})`,
              reference: reference || receivable.invoiceNo,
              transactionDate: new Date(),
              recordedById,
            },
          });
          bankTxId = bankTx.id;

          await tx.bankAccount.update({
            where: { id: bankAccountId },
            data: { balance: newBalance },
          });
        }

        // 2. Generate collision-free Payment Transaction Number
        const currentYear = new Date().getFullYear();
        const countPay = await tx.paymentTransaction.count();
        let nextPayNum = countPay + 1;
        let paymentNo = `PAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
        while (await tx.paymentTransaction.findUnique({ where: { paymentNo } })) {
          nextPayNum++;
          paymentNo = `PAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
        }

        const newPaid = Number((receivable.paidAmount + amount).toFixed(2));
        const newBalance = Math.max(0, Number((receivable.totalAmount - newPaid).toFixed(2)));
        const newStatus: PaymentStatus = newBalance <= 0.01 ? PaymentStatus.PAID : PaymentStatus.PARTIAL;

        // 3. Update receivable balance
        await tx.customerReceivable.update({
          where: { id: receivableId },
          data: {
            paidAmount: newPaid,
            balance: newBalance,
            status: newStatus,
          },
        });

        // 4. Create immutable PaymentTransaction record
        const paymentTxn = await tx.paymentTransaction.create({
          data: {
            paymentNo,
            customerId: receivable.customerId,
            receivableId,
            amount,
            method: method || 'BANK_TRANSFER',
            reference: reference || null,
            bankAccountId: bankAccountId || null,
            recordedById,
            notes: bankTxId ? `Credited via BankTx ${bankTxId}` : undefined,
          },
          include: {
            customers: { select: { id: true, name: true } },
            bank_accounts: { select: { id: true, accountName: true, bankName: true } },
            users: { select: { id: true, name: true } },
          },
        });

        return paymentTxn;
      },
      { maxWait: 15000, timeout: 30000 },
    );
  }

  /**
   * AR Aging Report (Current, 30, 60, 90, 90+ days)
   */
  async getAgingReport() {
    const now = new Date();
    const receivables = await this.prisma.customerReceivable.findMany({
      where: { status: { not: PaymentStatus.PAID } },
      include: { customers: { select: { id: true, name: true, customerId: true, phone: true } } },
      orderBy: { dueDate: 'asc' },
    });

    const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
    for (const r of receivables) {
      const days = Math.floor((now.getTime() - r.dueDate.getTime()) / 86400000);
      if (days <= 0) buckets.current += r.balance;
      else if (days <= 30) buckets.days30 += r.balance;
      else if (days <= 60) buckets.days60 += r.balance;
      else if (days <= 90) buckets.days90 += r.balance;
      else buckets.over90 += r.balance;
    }

    return {
      buckets: {
        current: Number(buckets.current.toFixed(2)),
        days30: Number(buckets.days30.toFixed(2)),
        days60: Number(buckets.days60.toFixed(2)),
        days90: Number(buckets.days90.toFixed(2)),
        over90: Number(buckets.over90.toFixed(2)),
      },
      receivables,
      totalOutstanding: Number(receivables.reduce((s, r) => s + r.balance, 0).toFixed(2)),
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  2. ACCOUNTS PAYABLE (SUPPLIER OBLIGATIONS)
  // ═══════════════════════════════════════════════════════════

  async findAllPayables(query: PaginationDto & { supplierId?: string; status?: PaymentStatus }) {
    const { page = 1, limit = 20, search, supplierId, status } = query as any;
    const skip = (page - 1) * limit;

    const where: Prisma.SupplierPayableWhereInput = {
      ...(supplierId && { supplierId }),
      ...(status && { status }),
      ...(search && {
        OR: [
          { payableNo: { contains: search, mode: 'insensitive' } },
          { invoiceNo: { contains: search, mode: 'insensitive' } },
          { suppliers: { name: { contains: search, mode: 'insensitive' } } },
          { purchase_orders: { orderNo: { contains: search, mode: 'insensitive' } } },
          { receiving_records: { grnNo: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.supplierPayable.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          suppliers: { select: { id: true, name: true, supplierId: true, phone: true } },
          purchase_orders: { select: { id: true, orderNo: true, agreedPricePerKg: true } },
          receiving_records: { select: { id: true, grnNo: true, acceptedWeightKg: true, receivedDate: true } },
          supplier_payments: {
            orderBy: { paymentDate: 'desc' },
            include: {
              bank_accounts: { select: { id: true, accountName: true, bankName: true } },
              users: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.supplierPayable.count({ where }),
    ]);

    return paginate(data, total, page, limit);
  }

  async findPayableById(id: string) {
    const payable = await this.prisma.supplierPayable.findUnique({
      where: { id },
      include: {
        suppliers: true,
        purchase_orders: true,
        receiving_records: {
          include: {
            quality_inspections: true,
          },
        },
        supplier_payments: {
          include: {
            bank_accounts: true,
            users: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    if (!payable) throw new NotFoundException(`Supplier payable '${id}' not found.`);
    return payable;
  }

  /**
   * Authoritative Supplier Payment Execution
   * Decrements supplier payable balance, verifies bank account funds, debits company bank account,
   * logs bank transaction, and creates immutable SupplierPayment record.
   */
  async recordSupplierPayment(
    payableId: string,
    amount: number,
    method: string,
    reference: string | undefined,
    bankAccountId: string | undefined,
    recordedById: string,
    notes?: string,
  ) {
    if (!amount || amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    const payable = await this.prisma.supplierPayable.findUnique({
      where: { id: payableId },
      include: { suppliers: true },
    });
    if (!payable) throw new NotFoundException(`Supplier payable '${payableId}' not found.`);
    if (payable.status === PaymentStatus.PAID) {
      throw new BadRequestException('Supplier payable obligation is already fully paid.');
    }
    if (amount > payable.balance + 0.01) {
      throw new BadRequestException(
        `Supplier payment (ETB ${amount.toLocaleString()}) exceeds remaining payable balance (ETB ${payable.balance.toLocaleString()}).`,
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        // 1. Debit company bank account and enforce non-negative balance
        let bankTxId: string | null = null;
        if (bankAccountId) {
          const bankAccount = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
          if (!bankAccount || !bankAccount.isActive) {
            throw new BadRequestException('Selected bank account is invalid or inactive.');
          }
          if (bankAccount.balance < amount) {
            throw new BadRequestException(
              `Insufficient funds in bank account ${bankAccount.accountName} (${bankAccount.bankName}). Available: ETB ${bankAccount.balance.toLocaleString()}, Required: ETB ${amount.toLocaleString()}.`,
            );
          }

          const newBankBalance = Number((bankAccount.balance - amount).toFixed(2));
          const countTx = await tx.bankTransaction.count();
          const currentYear = new Date().getFullYear();
          let nextTxNum = countTx + 1;
          let transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
            nextTxNum++;
            transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          }

          const bankTx = await tx.bankTransaction.create({
            data: {
              transactionNo,
              bankAccountId,
              type: 'WITHDRAWAL',
              amount,
              balanceAfter: newBankBalance,
              description: `Supplier payment: ${payable.suppliers.name} (Payable ${payable.payableNo})`,
              reference: reference || payable.payableNo,
              transactionDate: new Date(),
              recordedById,
            },
          });
          bankTxId = bankTx.id;

          await tx.bankAccount.update({
            where: { id: bankAccountId },
            data: { balance: newBankBalance },
          });
        }

        // 2. Generate collision-free Supplier Payment Number
        const currentYear = new Date().getFullYear();
        const countPay = await tx.supplierPayment.count();
        let nextPayNum = countPay + 1;
        let paymentNo = `SPAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
        while (await tx.supplierPayment.findUnique({ where: { paymentNo } })) {
          nextPayNum++;
          paymentNo = `SPAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
        }

        const newPaid = Number((payable.paidAmount + amount).toFixed(2));
        const newBalance = Math.max(0, Number((payable.totalAmount - newPaid).toFixed(2)));
        const newStatus: PaymentStatus = newBalance <= 0.01 ? PaymentStatus.PAID : PaymentStatus.PARTIAL;

        // 3. Update supplier payable balance
        await tx.supplierPayable.update({
          where: { id: payableId },
          data: {
            paidAmount: newPaid,
            balance: newBalance,
            status: newStatus,
          },
        });

        // 4. Create immutable SupplierPayment record
        const paymentTxn = await tx.supplierPayment.create({
          data: {
            paymentNo,
            supplierId: payable.supplierId,
            payableId,
            amount,
            method: method || 'BANK_TRANSFER',
            bankAccountId: bankAccountId || null,
            bankTxRef: bankTxId || null,
            reference: reference || null,
            recordedById,
            notes: notes || undefined,
          },
          include: {
            suppliers: { select: { id: true, name: true, supplierId: true } },
            bank_accounts: { select: { id: true, accountName: true, bankName: true } },
            users: { select: { id: true, name: true } },
          },
        });

        return paymentTxn;
      },
      { maxWait: 15000, timeout: 30000 },
    );
  }

  /**
   * Supplier Payables Summary & Aging
   */
  async getPayablesSummary() {
    const payables = await this.prisma.supplierPayable.findMany({
      include: { suppliers: { select: { name: true } } },
    });

    const now = new Date();
    const totalObligations = payables.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaid = payables.reduce((s, p) => s + p.paidAmount, 0);
    const totalOutstanding = payables.reduce((s, p) => s + p.balance, 0);
    const overdue = payables.filter((p) => p.status !== PaymentStatus.PAID && p.dueDate < now);

    return {
      totalObligations: Number(totalObligations.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      totalOutstanding: Number(totalOutstanding.toFixed(2)),
      overdueCount: overdue.length,
      overdueAmount: Number(overdue.reduce((s, p) => s + p.balance, 0).toFixed(2)),
      totalCount: payables.length,
    };
  }

  async getSupplierAgingReport() {
    const now = new Date();
    const payables = await this.prisma.supplierPayable.findMany({
      where: { status: { not: PaymentStatus.PAID } },
      include: { suppliers: { select: { id: true, name: true, supplierId: true } } },
      orderBy: { dueDate: 'asc' },
    });

    const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
    for (const p of payables) {
      const days = Math.floor((now.getTime() - p.dueDate.getTime()) / 86400000);
      if (days <= 0) buckets.current += p.balance;
      else if (days <= 30) buckets.days30 += p.balance;
      else if (days <= 60) buckets.days60 += p.balance;
      else if (days <= 90) buckets.days90 += p.balance;
      else buckets.over90 += p.balance;
    }

    return {
      buckets: {
        current: Number(buckets.current.toFixed(2)),
        days30: Number(buckets.days30.toFixed(2)),
        days60: Number(buckets.days60.toFixed(2)),
        days90: Number(buckets.days90.toFixed(2)),
        over90: Number(buckets.over90.toFixed(2)),
      },
      payables,
      totalOutstanding: Number(payables.reduce((s, p) => s + p.balance, 0).toFixed(2)),
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  3. UNIFIED FINANCE DASHBOARD & VAT RECONCILIATION
  // ═══════════════════════════════════════════════════════════

  async getFinanceDashboard() {
    const now = new Date();

    const [
      orders,
      receivables,
      payables,
      bankAccounts,
      expenses,
      recentCustomerPayments,
      recentSupplierPayments,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: { status: { not: 'CANCELLED' } },
        select: { totalAmount: true, subtotal: true, taxAmount: true, status: true },
      }),
      this.prisma.customerReceivable.findMany({
        include: { customers: { select: { name: true } } },
      }),
      this.prisma.supplierPayable.findMany({
        include: { suppliers: { select: { name: true } } },
      }),
      this.prisma.bankAccount.findMany({
        where: { isActive: true },
        include: { bank_transactions: { take: 5, orderBy: { transactionDate: 'desc' } } },
      }),
      this.prisma.expenseRecord.findMany({
        where: { status: 'APPROVED' },
        select: { amount: true, paidAt: true, status: true },
      }),
      this.prisma.paymentTransaction.findMany({
        take: 8,
        orderBy: { paymentDate: 'desc' },
        include: {
          customers: { select: { name: true } },
          bank_accounts: { select: { accountName: true, bankName: true } },
        },
      }),
      this.prisma.supplierPayment.findMany({
        take: 8,
        orderBy: { paymentDate: 'desc' },
        include: {
          suppliers: { select: { name: true } },
          bank_accounts: { select: { accountName: true, bankName: true } },
        },
      }),
    ]);

    // Commercial Sales
    const totalSalesVolume = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
    const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);

    // VAT Breakdown (Authoritative 15%)
    // Gross = Net + VAT => VAT = Gross * 15 / 115
    const totalVatCollected = Number(
      deliveredOrders.reduce((s, o) => s + (o.taxAmount || o.totalAmount * 15 / 115), 0).toFixed(2),
    );
    const netDeliveredRevenue = Number((deliveredRevenue - totalVatCollected).toFixed(2));

    // Accounts Receivable
    const totalInvoicedAR = receivables.reduce((s, r) => s + r.totalAmount, 0);
    const totalCollectedAR = receivables.reduce((s, r) => s + r.paidAmount, 0);
    const outstandingAR = receivables.reduce((s, r) => s + r.balance, 0);
    const overdueAR = receivables.filter((r) => r.status !== PaymentStatus.PAID && r.dueDate < now);

    // Accounts Payable
    const totalObligationsAP = payables.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaidAP = payables.reduce((s, p) => s + p.paidAmount, 0);
    const outstandingAP = payables.reduce((s, p) => s + p.balance, 0);
    const overdueAP = payables.filter((p) => p.status !== PaymentStatus.PAID && p.dueDate < now);

    // Treasury & Banking
    const totalBankBalance = Number(bankAccounts.reduce((s, a) => s + a.balance, 0).toFixed(2));

    // Expenses
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const paidExpenses = expenses.filter((e) => e.paidAt != null).reduce((s, e) => s + e.amount, 0);

    return {
      commercial: {
        totalSalesVolume: Number(totalSalesVolume.toFixed(2)),
        deliveredRevenue: Number(deliveredRevenue.toFixed(2)),
        netDeliveredRevenue,
        totalVatCollected,
      },
      receivables: {
        totalInvoiced: Number(totalInvoicedAR.toFixed(2)),
        totalCollected: Number(totalCollectedAR.toFixed(2)),
        outstanding: Number(outstandingAR.toFixed(2)),
        overdueCount: overdueAR.length,
        overdueAmount: Number(overdueAR.reduce((s, r) => s + r.balance, 0).toFixed(2)),
      },
      payables: {
        totalObligations: Number(totalObligationsAP.toFixed(2)),
        totalPaid: Number(totalPaidAP.toFixed(2)),
        outstanding: Number(outstandingAP.toFixed(2)),
        overdueCount: overdueAP.length,
        overdueAmount: Number(overdueAP.reduce((s, p) => s + p.balance, 0).toFixed(2)),
      },
      treasury: {
        totalCashBalance: totalBankBalance,
        accounts: bankAccounts.map((a) => ({
          id: a.id,
          accountName: a.accountName,
          bankName: a.bankName,
          accountNumber: a.accountNumber,
          currency: a.currency,
          balance: a.balance,
        })),
      },
      expenses: {
        totalApproved: Number(totalExpenses.toFixed(2)),
        totalPaid: Number(paidExpenses.toFixed(2)),
      },
      recentCustomerPayments,
      recentSupplierPayments,
    };
  }
}
