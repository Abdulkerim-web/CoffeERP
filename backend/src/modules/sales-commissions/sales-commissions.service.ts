import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommissionStatus, Prisma } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';
import {
  SALES_COMMISSION_RATE_BPS,
  SALES_COMMISSION_SETTING_KEY,
  calculateCommissionAmount,
  roundCurrency,
} from './commission.constants';
import { PayCommissionDto } from './dto/sales-commissions.dto';

@Injectable()
export class SalesCommissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCommissionRateBps(tx?: Prisma.TransactionClient): Promise<number> {
    const client = tx ?? this.prisma;
    const setting = await client.systemSetting.findUnique({
      where: { key: SALES_COMMISSION_SETTING_KEY },
    });
    if (setting?.value) {
      const parsed = parseInt(setting.value, 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 5000) {
        return parsed;
      }
    }
    return SALES_COMMISSION_RATE_BPS;
  }

  /**
   * Accrue commission inside the customer payment database transaction.
   * Idempotent: at most one SalesCommission per PaymentTransaction.
   * Direct / unattributed customers (salesRepresentativeId == null) do not accrue commission.
   */
  async accrueCommissionForPaymentTx(
    tx: Prisma.TransactionClient,
    paymentTxn: {
      id: string;
      customerId: string;
      receivableId: string;
      amount: number;
      paymentDate: Date;
    },
  ) {
    const customer = await tx.customer.findUnique({
      where: { id: paymentTxn.customerId },
      select: { id: true, salesRepresentativeId: true },
    });

    if (!customer || !customer.salesRepresentativeId) {
      return null;
    }

    // Idempotency guard
    const existing = await tx.salesCommission.findUnique({
      where: { paymentTransactionId: paymentTxn.id },
    });
    if (existing) {
      return existing;
    }

    const rateBps = await this.getCommissionRateBps(tx);
    const paymentAmount = roundCurrency(Number(paymentTxn.amount));
    const commissionAmount = calculateCommissionAmount(paymentAmount, rateBps);
    if (commissionAmount <= 0) {
      return null;
    }

    const currentYear = new Date(paymentTxn.paymentDate || Date.now()).getFullYear();
    const count = await tx.salesCommission.count();
    let nextNum = count + 1;
    let commissionNo = `COM-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    while (await tx.salesCommission.findUnique({ where: { commissionNo } })) {
      nextNum++;
      commissionNo = `COM-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    }

    const rateDecimal = (rateBps / 10000).toFixed(4);

    return tx.salesCommission.create({
      data: {
        commissionNo,
        salesRepresentativeId: customer.salesRepresentativeId,
        customerId: customer.id,
        paymentTransactionId: paymentTxn.id,
        receivableId: paymentTxn.receivableId,
        paymentDate: paymentTxn.paymentDate || new Date(),
        paymentAmount: paymentAmount.toFixed(2),
        commissionRate: rateDecimal,
        commissionAmount: commissionAmount.toFixed(2),
        paidAmount: '0.00',
        outstandingAmount: commissionAmount.toFixed(2),
        status: CommissionStatus.UNPAID,
      },
    });
  }

  /**
   * Traceable reversal of an unpaid commission when a customer payment is voided/reversed.
   */
  async reverseCommissionForPayment(
    paymentTransactionId: string,
    reason: string,
    userId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const commission = await tx.salesCommission.findUnique({
        where: { paymentTransactionId },
      });
      if (!commission) {
        throw new NotFoundException('Commission record for this payment not found.');
      }
      if (commission.status === CommissionStatus.REVERSED) {
        return commission;
      }
      if (Number(commission.paidAmount) > 0) {
        throw new BadRequestException(
          'Cannot reverse a commission that already has settlement payments recorded.',
        );
      }

      const updated = await tx.salesCommission.update({
        where: { id: commission.id },
        data: {
          status: CommissionStatus.REVERSED,
          outstandingAmount: '0.00',
          reversedAt: new Date(),
          reversalReason: reason,
          reversedById: userId,
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'UPDATE',
          entityType: 'SalesCommission',
          entityId: commission.id,
          oldValues: { status: commission.status, outstandingAmount: commission.outstandingAmount },
          newValues: { status: CommissionStatus.REVERSED, reversalReason: reason },
        },
      });

      return updated;
    });
  }

  async getDashboardSummary() {
    const rateBps = await this.getCommissionRateBps();

    const [
      attributedOrdersAgg,
      attributedPaymentsAgg,
      commissionsAgg,
      repsWithBalanceRows,
      activeRepsCount,
      attributedCustomersCount,
    ] = await Promise.all([
      this.prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          customers: { salesRepresentativeId: { not: null } },
          status: { notIn: ['CANCELLED', 'REJECTED'] },
        },
      }),
      this.prisma.paymentTransaction.aggregate({
        _sum: { amount: true },
        where: {
          customers: { salesRepresentativeId: { not: null } },
        },
      }),
      this.prisma.salesCommission.aggregate({
        _sum: {
          commissionAmount: true,
          paidAmount: true,
          outstandingAmount: true,
        },
        where: { status: { not: CommissionStatus.REVERSED } },
      }),
      this.prisma.salesCommission.groupBy({
        by: ['salesRepresentativeId'],
        where: {
          status: { in: [CommissionStatus.UNPAID, CommissionStatus.PARTIALLY_PAID] },
          outstandingAmount: { gt: 0 },
        },
      }),
      this.prisma.salesRepresentative.count({ where: { status: 'ACTIVE' } }),
      this.prisma.customer.count({ where: { salesRepresentativeId: { not: null }, isActive: true } }),
    ]);

    return {
      commissionRatePercent: rateBps / 100,
      totalAttributedCustomerSales: roundCurrency(Number(attributedOrdersAgg._sum.totalAmount || 0)),
      totalAttributedPaymentsCollected: roundCurrency(Number(attributedPaymentsAgg._sum.amount || 0)),
      totalCommissionAccrued: roundCurrency(Number(commissionsAgg._sum.commissionAmount || 0)),
      totalCommissionPaid: roundCurrency(Number(commissionsAgg._sum.paidAmount || 0)),
      totalCommissionOutstanding: roundCurrency(Number(commissionsAgg._sum.outstandingAmount || 0)),
      repsWithOutstandingBalance: repsWithBalanceRows.length,
      activeRepsCount,
      attributedCustomersCount,
    };
  }

  async getLedger(query: {
    page?: number;
    limit?: number;
    search?: string;
    salesRepresentativeId?: string;
    customerId?: string;
    status?: CommissionStatus;
    fromDate?: string;
    toDate?: string;
    sortBy?: string;
    order?: 'asc' | 'desc';
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SalesCommissionWhereInput = {
      ...(query.salesRepresentativeId && { salesRepresentativeId: query.salesRepresentativeId }),
      ...(query.customerId && { customerId: query.customerId }),
      ...(query.status && { status: query.status }),
      ...((query.fromDate || query.toDate) && {
        paymentDate: {
          ...(query.fromDate && { gte: new Date(query.fromDate) }),
          ...(query.toDate && { lte: new Date(`${query.toDate}T23:59:59.999Z`) }),
        },
      }),
      ...(query.search?.trim() && {
        OR: [
          { commissionNo: { contains: query.search.trim(), mode: 'insensitive' } },
          { sales_representative: { repCode: { contains: query.search.trim(), mode: 'insensitive' } } },
          { sales_representative: { fullName: { contains: query.search.trim(), mode: 'insensitive' } } },
          { customer: { name: { contains: query.search.trim(), mode: 'insensitive' } } },
          { payment_transaction: { paymentNo: { contains: query.search.trim(), mode: 'insensitive' } } },
          { receivable: { invoiceNo: { contains: query.search.trim(), mode: 'insensitive' } } },
        ],
      }),
    };

    const allowedSort = new Set(['paymentDate', 'commissionAmount', 'outstandingAmount', 'createdAt']);
    const sortBy = allowedSort.has(query.sortBy || '') ? (query.sortBy as string) : 'paymentDate';
    const sortOrder = query.order === 'asc' ? 'asc' : 'desc';

    const [rows, total] = await Promise.all([
      this.prisma.salesCommission.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          sales_representative: {
            select: { id: true, repCode: true, fullName: true, status: true },
          },
          customer: {
            select: { id: true, customerId: true, name: true },
          },
          payment_transaction: {
            select: { id: true, paymentNo: true, method: true, reference: true, paymentDate: true },
          },
          receivable: {
            select: { id: true, invoiceNo: true },
          },
          allocations: {
            include: {
              commission_payment: {
                select: { id: true, settlementNo: true, paymentDate: true, paymentMethod: true, reference: true },
              },
            },
          },
        },
      }),
      this.prisma.salesCommission.count({ where }),
    ]);

    const data = rows.map((r) => ({
      ...r,
      paymentAmount: Number(r.paymentAmount),
      commissionRate: Number(r.commissionRate),
      commissionAmount: Number(r.commissionAmount),
      paidAmount: Number(r.paidAmount),
      outstandingAmount: Number(r.outstandingAmount),
    }));

    return paginate(data, total, page, limit);
  }

  async getRepresentativeOutstanding(repId: string) {
    const rep = await this.prisma.salesRepresentative.findUnique({
      where: { id: repId },
      select: { id: true, repCode: true, fullName: true, phone: true, status: true },
    });
    if (!rep) {
      throw new NotFoundException('Sales representative not found.');
    }

    const commissions = await this.prisma.salesCommission.findMany({
      where: {
        salesRepresentativeId: repId,
        status: { in: [CommissionStatus.UNPAID, CommissionStatus.PARTIALLY_PAID] },
        outstandingAmount: { gt: 0 },
      },
      orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
      include: {
        customer: { select: { id: true, customerId: true, name: true } },
        payment_transaction: { select: { id: true, paymentNo: true, paymentDate: true } },
        receivable: { select: { id: true, invoiceNo: true } },
      },
    });

    const mapped = commissions.map((c) => ({
      ...c,
      paymentAmount: Number(c.paymentAmount),
      commissionRate: Number(c.commissionRate),
      commissionAmount: Number(c.commissionAmount),
      paidAmount: Number(c.paidAmount),
      outstandingAmount: Number(c.outstandingAmount),
    }));

    const totalOutstanding = roundCurrency(
      mapped.reduce((sum, c) => sum + c.outstandingAmount, 0),
    );

    return {
      representative: rep,
      totalOutstanding,
      commissions: mapped,
    };
  }

  async payCommission(dto: PayCommissionDto, recordedById: string) {
    const requestedTotal = roundCurrency(Number(dto.totalAmount));
    if (!Number.isFinite(requestedTotal) || requestedTotal <= 0) {
      throw new BadRequestException('Commission payment amount must be greater than zero.');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const rep = await tx.salesRepresentative.findUnique({
          where: { id: dto.salesRepresentativeId },
          select: { id: true, repCode: true, fullName: true },
        });
        if (!rep) {
          throw new NotFoundException('Sales representative not found.');
        }

        const eligible = await tx.salesCommission.findMany({
          where: {
            salesRepresentativeId: rep.id,
            status: { in: [CommissionStatus.UNPAID, CommissionStatus.PARTIALLY_PAID] },
            outstandingAmount: { gt: 0 },
          },
          orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
        });

        const totalAvailable = roundCurrency(
          eligible.reduce((sum, c) => sum + Number(c.outstandingAmount), 0),
        );

        if (totalAvailable <= 0) {
          throw new BadRequestException(
            `${rep.fullName} (${rep.repCode}) has no outstanding commission balance.`,
          );
        }

        if (requestedTotal > totalAvailable + 0.001) {
          throw new BadRequestException(
            `Payment amount (ETB ${requestedTotal.toFixed(2)}) exceeds available outstanding commission (ETB ${totalAvailable.toFixed(2)}).`,
          );
        }

        // Build allocation plan (explicit or FIFO)
        const allocationPlan: Array<{
          commission: (typeof eligible)[number];
          amount: number;
        }> = [];

        if (dto.allocations && dto.allocations.length > 0) {
          const seenIds = new Set<string>();
          let allocSum = 0;
          const byId = new Map(eligible.map((c) => [c.id, c]));

          for (const item of dto.allocations) {
            if (seenIds.has(item.salesCommissionId)) {
              throw new BadRequestException('Duplicate commission entry in allocations.');
            }
            seenIds.add(item.salesCommissionId);

            const comm = byId.get(item.salesCommissionId);
            if (!comm) {
              throw new BadRequestException(
                `Commission '${item.salesCommissionId}' is not eligible or does not belong to this representative.`,
              );
            }
            const amt = roundCurrency(Number(item.amount));
            if (amt <= 0) {
              throw new BadRequestException('Allocated amount must be positive.');
            }
            const out = roundCurrency(Number(comm.outstandingAmount));
            if (amt > out + 0.001) {
              throw new BadRequestException(
                `Allocated amount (ETB ${amt.toFixed(2)}) exceeds outstanding balance (ETB ${out.toFixed(2)}) for ${comm.commissionNo}.`,
              );
            }
            allocSum = roundCurrency(allocSum + amt);
            allocationPlan.push({ commission: comm, amount: amt });
          }

          if (Math.abs(allocSum - requestedTotal) > 0.01) {
            throw new BadRequestException(
              `Sum of selected allocations (ETB ${allocSum.toFixed(2)}) must equal total payment amount (ETB ${requestedTotal.toFixed(2)}).`,
            );
          }
        } else {
          let remaining = requestedTotal;
          for (const comm of eligible) {
            if (remaining <= 0.001) break;
            const out = roundCurrency(Number(comm.outstandingAmount));
            const take = roundCurrency(Math.min(remaining, out));
            if (take > 0) {
              allocationPlan.push({ commission: comm, amount: take });
              remaining = roundCurrency(remaining - take);
            }
          }
        }

        // Generate collision-free settlementNo
        const currentYear = new Date().getFullYear();
        const count = await tx.salesCommissionPayment.count();
        let nextNum = count + 1;
        let settlementNo = `CPAY-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        while (await tx.salesCommissionPayment.findUnique({ where: { settlementNo } })) {
          nextNum++;
          settlementNo = `CPAY-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        }

        const settlement = await tx.salesCommissionPayment.create({
          data: {
            settlementNo,
            salesRepresentativeId: rep.id,
            totalAmount: requestedTotal.toFixed(2),
            paymentMethod: dto.paymentMethod,
            reference: dto.reference?.trim() || null,
            notes: dto.notes?.trim() || null,
            recordedById,
          },
        });

        // Apply allocations with optimistic/atomic balance check
        for (const plan of allocationPlan) {
          const c = plan.commission;
          const prevPaid = roundCurrency(Number(c.paidAmount));
          const commAmt = roundCurrency(Number(c.commissionAmount));
          const newPaid = roundCurrency(prevPaid + plan.amount);
          const newOutstanding = Math.max(0, roundCurrency(commAmt - newPaid));
          const newStatus =
            newOutstanding <= 0.001 ? CommissionStatus.PAID : CommissionStatus.PARTIALLY_PAID;

          const updated = await tx.salesCommission.updateMany({
            where: {
              id: c.id,
              outstandingAmount: { gte: plan.amount },
              status: { in: [CommissionStatus.UNPAID, CommissionStatus.PARTIALLY_PAID] },
            },
            data: {
              paidAmount: newPaid.toFixed(2),
              outstandingAmount: newOutstanding.toFixed(2),
              status: newStatus,
            },
          });

          if (updated.count === 0) {
            throw new ConflictException(
              `Commission ${c.commissionNo} was modified concurrently. Please refresh and retry.`,
            );
          }

          await tx.commissionPaymentAllocation.create({
            data: {
              commissionPaymentId: settlement.id,
              salesCommissionId: c.id,
              allocatedAmount: plan.amount.toFixed(2),
            },
          });
        }

        await tx.auditLog.create({
          data: {
            userId: recordedById,
            action: 'CREATE',
            entityType: 'SalesCommissionPayment',
            entityId: settlement.id,
            newValues: {
              settlementNo,
              salesRepresentativeId: rep.id,
              repCode: rep.repCode,
              totalAmount: requestedTotal,
              paymentMethod: dto.paymentMethod,
              reference: dto.reference || null,
              settledCommissionCount: allocationPlan.length,
            },
          },
        });

        return this.getPaymentByIdTx(tx, settlement.id);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 15000,
        timeout: 30000,
      },
    );
  }

  private async getPaymentByIdTx(tx: Prisma.TransactionClient, id: string) {
    const payment = await tx.salesCommissionPayment.findUnique({
      where: { id },
      include: {
        sales_representative: { select: { id: true, repCode: true, fullName: true } },
        recorded_by: { select: { id: true, name: true, email: true } },
        allocations: {
          include: {
            sales_commission: {
              select: {
                id: true,
                commissionNo: true,
                commissionAmount: true,
                paidAmount: true,
                outstandingAmount: true,
                status: true,
                customer: { select: { id: true, name: true, customerId: true } },
              },
            },
          },
        },
      },
    });
    if (!payment) throw new NotFoundException('Commission settlement record not found.');
    return {
      ...payment,
      totalAmount: Number(payment.totalAmount),
      allocations: payment.allocations.map((a) => ({
        ...a,
        allocatedAmount: Number(a.allocatedAmount),
        sales_commission: {
          ...a.sales_commission,
          commissionAmount: Number(a.sales_commission.commissionAmount),
          paidAmount: Number(a.sales_commission.paidAmount),
          outstandingAmount: Number(a.sales_commission.outstandingAmount),
        },
      })),
    };
  }

  async getPaymentHistory(query: {
    page?: number;
    limit?: number;
    salesRepresentativeId?: string;
    search?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SalesCommissionPaymentWhereInput = {
      ...(query.salesRepresentativeId && { salesRepresentativeId: query.salesRepresentativeId }),
      ...(query.search?.trim() && {
        OR: [
          { settlementNo: { contains: query.search.trim(), mode: 'insensitive' } },
          { reference: { contains: query.search.trim(), mode: 'insensitive' } },
          { sales_representative: { fullName: { contains: query.search.trim(), mode: 'insensitive' } } },
          { sales_representative: { repCode: { contains: query.search.trim(), mode: 'insensitive' } } },
        ],
      }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.salesCommissionPayment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          sales_representative: { select: { id: true, repCode: true, fullName: true } },
          recorded_by: { select: { id: true, name: true, email: true } },
          allocations: {
            include: {
              sales_commission: {
                select: {
                  id: true,
                  commissionNo: true,
                  customer: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.salesCommissionPayment.count({ where }),
    ]);

    const data = rows.map((p) => ({
      ...p,
      totalAmount: Number(p.totalAmount),
      allocations: p.allocations.map((a) => ({
        ...a,
        allocatedAmount: Number(a.allocatedAmount),
      })),
    }));

    return paginate(data, total, page, limit);
  }

  async getPaymentById(id: string) {
    return this.getPaymentByIdTx(this.prisma, id);
  }
}
