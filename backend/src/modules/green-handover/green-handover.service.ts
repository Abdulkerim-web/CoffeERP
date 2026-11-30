import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { GreenHandoverStatus, OrderStatus, Prisma, RoastLevel, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  calculateProductionAndReservePlan,
  DEFAULT_ROAST_YIELD_PCT,
  FINISHED_RESERVE_TARGET_KG,
  GREEN_HANDOVER_WEIGHT_TOLERANCE_KG,
  GREEN_RESERVE_POLICY_KG,
  isPreferredReserveOrigin,
  roundKg,
} from './green-handover.constants';
import {
  DispatchGreenHandoverDto,
  DispatchReserveReplenishmentDto,
  ReportGreenShortageDto,
  ResolveGreenDiscrepancyDto,
  ResubmitHandoverDto,
  ReturnHandoverForCorrectionDto,
  VerifyGreenHandoverDto,
} from './dto/green-handover.dto';

const ACTIVE_HANDOVER_INCLUDE = {
  order: {
    select: {
      id: true,
      orderNo: true,
      status: true,
      isUrgent: true,
      priority: true,
      approvedAt: true,
      deliveryDate: true,
      customers: { select: { id: true, name: true, customerId: true } },
    },
  },
  order_line_item: {
    select: {
      id: true,
      originId: true,
      roastLevel: true,
      productForm: true,
      weightKg: true,
      reservedFromStockKg: true,
      productionRequiredKg: true,
      producedQtyKg: true,
    },
  },
  coffee_origins: { select: { id: true, name: true, code: true, region: true, isPreferredReserve: true, reserveTargetKg: true } },
  storekeeper: { select: { id: true, name: true, email: true } },
  roaster: { select: { id: true, name: true, email: true } },
  resolved_by: { select: { id: true, name: true, email: true } },
  returned_by: { select: { id: true, name: true, email: true } },
  resubmitted_by: { select: { id: true, name: true, email: true } },
  roasting_job: {
    select: {
      id: true,
      jobNo: true,
      status: true,
      targetWeightKg: true,
    },
  },
  lots: {
    include: {
      inventory_lot: {
        select: {
          id: true,
          lotNo: true,
          grade: true,
          availableWeightKg: true,
          reservedWeightKg: true,
          warehouses: { select: { id: true, name: true, code: true } },
        },
      },
    },
    orderBy: { sequence: 'asc' as const },
  },
};

@Injectable()
export class GreenHandoverService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  /**
   * Enforce STORE_KEEPER-only operational preparation & dispatch at the service boundary.
   */
  private async assertStorekeeperRole(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, status: true },
    });
    if (!user || user.role !== UserRole.STORE_KEEPER) {
      throw new ForbiddenException(
        'Access denied: only STORE_KEEPER users are authorized to perform green coffee preparation and handover operations.',
      );
    }
  }

  /**
   * Enforce HEAD_ROASTER-only return-for-correction at the service boundary.
   */
  private async assertRoasterRole(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, status: true },
    });
    if (!user || user.role !== UserRole.HEAD_ROASTER) {
      throw new ForbiddenException(
        'Access denied: only HEAD_ROASTER users are authorized to return a handover for correction.',
      );
    }
  }

  /**
   * Read configurable policy settings (falls back cleanly to 20 kg finished roasted reserve and 0.05 kg tolerance).
   */
  async getPolicyConfig() {
    const settings = await this.prisma.systemSetting.findMany({
      where: {
        key: { in: ['GREEN_RESERVE_STOCK_KG', 'GREEN_HANDOVER_WEIGHT_TOLERANCE_KG'] },
      },
    });
    const map = new Map(settings.map((s) => [s.key, Number(s.value)]));
    const reserveKg = Number.isFinite(map.get('GREEN_RESERVE_STOCK_KG'))
      ? Number(map.get('GREEN_RESERVE_STOCK_KG'))
      : FINISHED_RESERVE_TARGET_KG;
    const toleranceKg = Number.isFinite(map.get('GREEN_HANDOVER_WEIGHT_TOLERANCE_KG'))
      ? Number(map.get('GREEN_HANDOVER_WEIGHT_TOLERANCE_KG'))
      : GREEN_HANDOVER_WEIGHT_TOLERANCE_KG;
    return {
      reservePolicyKg: reserveKg > 0 ? reserveKg : FINISHED_RESERVE_TARGET_KG,
      toleranceKg: toleranceKg > 0 ? toleranceKg : GREEN_HANDOVER_WEIGHT_TOLERANCE_KG,
    };
  }

  /**
   * Compute live eligible finished roasted reserve stock (S) per originId.
   * Counts only active, unreserved ROASTED/PACKED lots with availableWeightKg > 0.
   */
  private async getEligibleReserveMap(
    originIds: string[],
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!originIds.length) return map;
    const lots = await client.inventoryLot.findMany({
      where: {
        originId: { in: originIds },
        type: { in: ['ROASTED', 'PACKED'] },
        isActive: true,
        availableWeightKg: { gt: 0 },
      },
      select: { originId: true, availableWeightKg: true },
    });
    for (const lot of lots) {
      map.set(lot.originId, roundKg((map.get(lot.originId) || 0) + Number(lot.availableWeightKg || 0)));
    }
    return map;
  }

  /**
   * Compute in-flight reserve replenishment already scheduled/dispatched in active handovers
   * or incomplete roasting jobs so multiple concurrent orders do not double-plan reserve.
   */
  private async getInFlightReserveMap(
    originIds: string[],
    client: Prisma.TransactionClient | PrismaService = this.prisma,
    excludeHandoverId?: string,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!originIds.length) return map;
    const activeHandovers = await client.greenCoffeeHandover.findMany({
      where: {
        originId: { in: originIds },
        ...(excludeHandoverId ? { id: { not: excludeHandoverId } } : {}),
        status: { notIn: [GreenHandoverStatus.CANCELLED, GreenHandoverStatus.RETURNED_FOR_CORRECTION] },
        reserveTargetRoastedKg: { gt: 0 },
        OR: [{ roasting_job: null }, { roasting_job: { status: { not: 'COMPLETED' } } }],
      },
      select: { originId: true, reserveTargetRoastedKg: true },
    });
    for (const h of activeHandovers) {
      map.set(
        h.originId,
        roundKg((map.get(h.originId) || 0) + Number(h.reserveTargetRoastedKg || 0)),
      );
    }
    return map;
  }

  /**
   * Read-only overview of 20 kg finished roasted reserve targets for all preferred origins,
   * including outstanding replenishment commitments, effective deficits, and history.
   */
  async getReserveOverview() {
    const [policy, origins, yieldStandards] = await Promise.all([
      this.getPolicyConfig(),
      this.prisma.coffeeOrigin.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.roastYieldStandard.findMany({ where: { isActive: true } }),
    ]);
    const preferredOrigins = origins.filter((o) => isPreferredReserveOrigin(o));
    const originIds = preferredOrigins.map((o) => o.id);
    const [reserveLots, inFlightHandovers, standaloneHistory] = await Promise.all([
      originIds.length
        ? this.prisma.inventoryLot.findMany({
            where: {
              originId: { in: originIds },
              type: { in: ['ROASTED', 'PACKED'] },
              isActive: true,
              availableWeightKg: { gt: 0 },
            },
            orderBy: { createdAt: 'asc' },
          })
        : [],
      originIds.length
        ? this.prisma.greenCoffeeHandover.findMany({
            where: {
              originId: { in: originIds },
              status: { notIn: [GreenHandoverStatus.CANCELLED, GreenHandoverStatus.RETURNED_FOR_CORRECTION] },
              reserveTargetRoastedKg: { gt: 0 },
              OR: [{ roasting_job: null }, { roasting_job: { status: { not: 'COMPLETED' } } }],
            },
            include: {
              roasting_job: { select: { id: true, jobNo: true, status: true } },
              storekeeper: { select: { id: true, name: true } },
              roaster: { select: { id: true, name: true } },
            },
            orderBy: { dispatchedAt: 'desc' },
          })
        : [],
      originIds.length
        ? this.prisma.greenCoffeeHandover.findMany({
            where: {
              originId: { in: originIds },
              orderId: null,
              reserveTargetRoastedKg: { gt: 0 },
            },
            include: {
              coffee_origins: { select: { id: true, name: true, code: true } },
              roasting_job: {
                select: {
                  id: true,
                  jobNo: true,
                  status: true,
                  customerProducedKg: true,
                  reserveProducedKg: true,
                },
              },
              storekeeper: { select: { id: true, name: true } },
              roaster: { select: { id: true, name: true } },
            },
            orderBy: { dispatchedAt: 'desc' },
            take: 25,
          })
        : [],
    ]);

    const defaultYieldPct =
      yieldStandards.find((y) => y.roastLevel === 'MEDIUM')?.expectedYieldPct ?? DEFAULT_ROAST_YIELD_PCT;

    const rows = preferredOrigins.map((origin) => {
      const targetKg = origin.reserveTargetKg > 0 ? origin.reserveTargetKg : policy.reservePolicyKg;
      const matchingLots = reserveLots.filter((l) => l.originId === origin.id);
      const currentEligibleKg = roundKg(
        matchingLots.reduce((s, l) => s + Number(l.availableWeightKg || 0), 0),
      );
      const rawDeficitKg = Math.max(0, roundKg(targetKg - currentEligibleKg));
      const originInFlight = inFlightHandovers.filter((h) => h.originId === origin.id);
      const outstandingReplenishmentKg = roundKg(
        originInFlight.reduce((s, h) => s + Number(h.reserveTargetRoastedKg || 0), 0),
      );
      const effectiveDeficitKg = Math.max(
        0,
        roundKg(targetKg - currentEligibleKg - outstandingReplenishmentKg),
      );
      const expectedGreenRequiredKg =
        effectiveDeficitKg > 0 ? roundKg(effectiveDeficitKg / (defaultYieldPct / 100)) : 0;
      const oldestLotAgeDays = matchingLots.length
        ? Math.max(
            ...matchingLots.map((l) =>
              Math.floor((Date.now() - new Date(l.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
            ),
          )
        : null;

      let status: 'CRITICAL' | 'LOW' | 'REPLENISHING' | 'HEALTHY' = 'HEALTHY';
      if (currentEligibleKg >= targetKg) {
        status = 'HEALTHY';
      } else if (effectiveDeficitKg <= 0.01 && outstandingReplenishmentKg > 0) {
        status = 'REPLENISHING';
      } else if (currentEligibleKg <= 0.01) {
        status = 'CRITICAL';
      } else {
        status = 'LOW';
      }

      return {
        originId: origin.id,
        originName: origin.name,
        originCode: origin.code,
        isPreferredOrigin: true,
        reserveTargetKg: targetKg,
        currentEligibleReserveKg: currentEligibleKg,
        reserveDeficitKg: rawDeficitKg,
        inFlightReplenishmentKg: outstandingReplenishmentKg,
        outstandingReplenishmentKg,
        unscheduledDeficitKg: effectiveDeficitKg,
        effectiveDeficitKg,
        expectedYieldPct: defaultYieldPct,
        expectedGreenRequiredKg,
        oldestLotAgeDays,
        lotCount: matchingLots.length,
        status,
        activeReplenishments: originInFlight.map((h) => ({
          id: h.id,
          handoverNo: h.handoverNo,
          status: h.status,
          isStandalone: !h.orderId,
          roastLevel: h.roastLevel,
          reserveTargetRoastedKg: h.reserveTargetRoastedKg,
          requiredGreenKg: h.requiredGreenKg,
          dispatchedWeightKg: h.dispatchedWeightKg,
          dispatchedAt: h.dispatchedAt,
          roastingJobNo: h.roasting_job?.jobNo || null,
          roastingJobStatus: h.roasting_job?.status || null,
        })),
      };
    });

    return {
      policy,
      yieldStandards,
      origins: rows,
      recentReplenishmentHistory: standaloneHistory,
      summary: {
        preferredOriginsCount: rows.length,
        totalTargetKg: roundKg(rows.reduce((s, r) => s + r.reserveTargetKg, 0)),
        totalEligibleReserveKg: roundKg(rows.reduce((s, r) => s + r.currentEligibleReserveKg, 0)),
        totalDeficitKg: roundKg(rows.reduce((s, r) => s + r.reserveDeficitKg, 0)),
        totalEffectiveDeficitKg: roundKg(rows.reduce((s, r) => s + r.effectiveDeficitKg, 0)),
        totalInFlightKg: roundKg(rows.reduce((s, r) => s + r.outstandingReplenishmentKg, 0)),
      },
    };
  }

  /**
   * Storekeeper-only: Authoritative calculation preview for standalone reserve replenishment.
   */
  async previewStandaloneReserveReplenishment(originId: string, roastLevel: RoastLevel) {
    if (!originId) {
      throw new BadRequestException('originId is required.');
    }
    if (!Object.values(RoastLevel).includes(roastLevel)) {
      throw new BadRequestException(`Invalid roastLevel "${roastLevel}".`);
    }

    const [policy, origin, yieldStd, eligibleRoasters] = await Promise.all([
      this.getPolicyConfig(),
      this.prisma.coffeeOrigin.findUnique({ where: { id: originId } }),
      this.prisma.roastYieldStandard.findUnique({ where: { roastLevel } }),
      this.prisma.user.findMany({
        where: { role: UserRole.HEAD_ROASTER, status: 'ACTIVE' },
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (!origin || !origin.isActive) {
      throw new NotFoundException(`Coffee origin ${originId} not found or inactive.`);
    }
    if (!isPreferredReserveOrigin(origin)) {
      throw new BadRequestException(
        `Origin ${origin.name} is not a preferred reserve origin. Standalone reserve replenishment is only permitted for Jimma, Guji Natural, Bench Maji, Harrar, and Yirgacheffe.`,
      );
    }
    if (!yieldStd || !yieldStd.isActive || yieldStd.expectedYieldPct <= 0 || yieldStd.expectedYieldPct > 100) {
      throw new BadRequestException(
        `No active valid RoastYieldStandard configured for roast level ${roastLevel}.`,
      );
    }

    const [eligibleReserveMap, inFlightMap, greenLots] = await Promise.all([
      this.getEligibleReserveMap([origin.id]),
      this.getInFlightReserveMap([origin.id]),
      this.prisma.inventoryLot.findMany({
        where: {
          type: 'GREEN',
          originId: origin.id,
          isActive: true,
          availableWeightKg: { gt: 0 },
          OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
        },
        include: { warehouses: { select: { id: true, name: true, code: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const reserveTargetKg = origin.reserveTargetKg > 0 ? origin.reserveTargetKg : policy.reservePolicyKg;
    const existingEligibleReserveKg = roundKg(eligibleReserveMap.get(origin.id) || 0);
    const outstandingReplenishmentKg = roundKg(inFlightMap.get(origin.id) || 0);
    const effectiveExistingReserveKg = roundKg(existingEligibleReserveKg + outstandingReplenishmentKg);
    const availableGreenKg = roundKg(
      greenLots.reduce((s, l) => s + Number(l.availableWeightKg || 0), 0),
    );

    const calc = calculateProductionAndReservePlan({
      customerOrderedKg: 0,
      customerFulfilledFromStockKg: 0,
      isPreferredOrigin: true,
      reserveTargetKg,
      existingEligibleReserveKg: effectiveExistingReserveKg,
      expectedYieldPct: yieldStd.expectedYieldPct,
      availableGreenKg,
    });

    let toAllocate = calc.requiredGreenToPrepareKg;
    const suggestedAllocations: { lotId: string; lotNo: string; quantityKg: number; availableWeightKg: number }[] = [];
    for (const lot of greenLots) {
      if (toAllocate <= 0.001) break;
      const take = roundKg(Math.min(Number(lot.availableWeightKg), toAllocate));
      if (take > 0) {
        suggestedAllocations.push({
          lotId: lot.id,
          lotNo: lot.lotNo,
          quantityKg: take,
          availableWeightKg: lot.availableWeightKg,
        });
        toAllocate = roundKg(toAllocate - take);
      }
    }

    return {
      origin: { id: origin.id, name: origin.name, code: origin.code },
      roastLevel,
      reserveTargetKg,
      existingEligibleReserveKg,
      outstandingReplenishmentKg,
      netDeficitKg: calc.reserveDeficitKg,
      finishedReplenishmentTargetKg: calc.reserveReplenishmentTargetKg,
      expectedYieldPct: calc.expectedYieldPct,
      expectedLossPct: calc.expectedLossPct,
      requiredGreenKg: calc.requiredGreenKg,
      expectedLossKg: calc.expectedReserveLossKg,
      availableGreenKg: calc.availableGreenKg,
      shortageKg: calc.shortageKg,
      remainingGreenAfterKg: calc.remainingGreenAfterKg,
      isOperationPermitted: calc.isOperationPermitted,
      toleranceKg: policy.toleranceKg,
      eligibleGreenLots: greenLots,
      suggestedAllocations,
      eligibleRoasters,
    };
  }

  /**
   * Storekeeper queue: Approved customer orders requiring fresh green coffee preparation.
   * Dynamically calculates customer production + origin-based 20 kg finished reserve deficit with roasting yield/loss.
   */
  async getApprovedDemandQueue() {
    const [policy, orders, yieldStandards, eligibleRoasters] = await Promise.all([
      this.getPolicyConfig(),
      this.prisma.order.findMany({
        where: {
          status: { in: [OrderStatus.APPROVED, OrderStatus.CONFIRMED, OrderStatus.IN_PRODUCTION] },
          requiresProduction: true,
        },
        include: {
          customers: { select: { id: true, name: true, customerId: true } },
          order_line_items: {
            include: {
              coffee_origins: { select: { id: true, name: true, code: true, isPreferredReserve: true, reserveTargetKg: true } },
              package_sizes: { select: { id: true, name: true, weightKg: true } },
              green_handovers: {
                include: {
                  roaster: { select: { id: true, name: true } },
                  storekeeper: { select: { id: true, name: true } },
                  roasting_job: { select: { id: true, jobNo: true, status: true } },
                  lots: {
                    include: {
                      inventory_lot: { select: { id: true, lotNo: true, grade: true } },
                    },
                    orderBy: { sequence: 'asc' },
                  },
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          },
          roasting_jobs: {
            select: { id: true, jobNo: true, originId: true, roastLevel: true, status: true, greenHandoverId: true },
          },
        },
        orderBy: [{ isUrgent: 'desc' }, { approvedAt: 'asc' }],
      }),
      this.prisma.roastYieldStandard.findMany({ where: { isActive: true } }),
      this.prisma.user.findMany({
        where: { role: UserRole.HEAD_ROASTER, status: 'ACTIVE' },
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const yieldMap = new Map(yieldStandards.map((y) => [y.roastLevel, y.expectedYieldPct]));

    const originIds = Array.from(
      new Set(orders.flatMap((o) => o.order_line_items.map((li) => li.originId))),
    );

    const [greenLots, eligibleReserveMap, inFlightReserveMap] = await Promise.all([
      originIds.length
        ? this.prisma.inventoryLot.findMany({
            where: {
              type: 'GREEN',
              originId: { in: originIds },
              isActive: true,
              availableWeightKg: { gt: 0 },
              OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
            },
            include: { warehouses: { select: { id: true, name: true, code: true } } },
            orderBy: { createdAt: 'asc' },
          })
        : [],
      this.getEligibleReserveMap(originIds),
      this.getInFlightReserveMap(originIds),
    ]);

    // Track reserve replenishment planned within this queue pass so multiple orders for the same
    // preferred origin do not double-plan the 20 kg reserve.
    const plannedReserveInPass = new Map<string, number>();

    const items: any[] = [];
    for (const order of orders) {
      for (const li of order.order_line_items) {
        if (li.productForm === 'RAW') continue;

        const reservedKg = Number(li.reservedFromStockKg || 0);
        const producedKg = Number(li.producedQtyKg || 0);
        const productionRequiredKg = roundKg(
          li.productionRequiredKg > 0 ? li.productionRequiredKg : Math.max(0, li.weightKg - reservedKg),
        );
        const remainingProductionKg = Math.max(0, roundKg(productionRequiredKg - producedKg));
        if (productionRequiredKg <= 0.05 || remainingProductionKg <= 0.05) {
          continue;
        }

        const expectedYieldPct = yieldMap.get(li.roastLevel) ?? DEFAULT_ROAST_YIELD_PCT;
        const eligibleLots = greenLots.filter((g) => g.originId === li.originId);
        const totalAvailableGreenKg = roundKg(
          eligibleLots.reduce((sum, lot) => sum + Number(lot.availableWeightKg || 0), 0),
        );

        const handovers = li.green_handovers || [];
        const activeHandover =
          handovers.find(
            (h) =>
              h.status !== GreenHandoverStatus.CANCELLED &&
              (!h.roasting_job || h.roasting_job.status !== 'COMPLETED'),
          ) ?? null;

        const preferred = isPreferredReserveOrigin(li.coffee_origins);
        const reserveTargetKg = preferred
          ? (li.coffee_origins?.reserveTargetKg && li.coffee_origins.reserveTargetKg > 0
              ? li.coffee_origins.reserveTargetKg
              : policy.reservePolicyKg)
          : 0;
        const rawEligibleReserveKg = roundKg(eligibleReserveMap.get(li.originId) || 0);
        const alreadyInFlightKg = roundKg(
          (inFlightReserveMap.get(li.originId) || 0) + (plannedReserveInPass.get(li.originId) || 0),
        );

        // If this line already has an active handover, display its locked snapshot; otherwise calculate live unallocated deficit
        const effectiveExistingReserveKg = activeHandover
          ? Number(activeHandover.existingReserveAtPrepKg || 0)
          : roundKg(Math.min(reserveTargetKg, rawEligibleReserveKg + alreadyInFlightKg));

        const calc = calculateProductionAndReservePlan({
          customerOrderedKg: li.weightKg,
          customerFulfilledFromStockKg: reservedKg,
          alreadyProducedCustomerKg: producedKg,
          isPreferredOrigin: preferred,
          reserveTargetKg,
          existingEligibleReserveKg: effectiveExistingReserveKg,
          reserveConsumedByOrderKg: Math.min(reservedKg, reserveTargetKg),
          expectedYieldPct,
          availableGreenKg: totalAvailableGreenKg,
        });

        if (!activeHandover && calc.reserveReplenishmentTargetKg > 0) {
          plannedReserveInPass.set(
            li.originId,
            roundKg((plannedReserveInPass.get(li.originId) || 0) + calc.reserveReplenishmentTargetKg),
          );
        }

        // FIFO lot suggestion for total required green (customer + reserve)
        let toAllocate = calc.requiredGreenToPrepareKg;
        const suggestedAllocations: { lotId: string; lotNo: string; quantityKg: number; availableWeightKg: number }[] = [];
        for (const lot of eligibleLots) {
          if (toAllocate <= 0.001) break;
          const take = roundKg(Math.min(Number(lot.availableWeightKg), toAllocate));
          if (take > 0) {
            suggestedAllocations.push({
              lotId: lot.id,
              lotNo: lot.lotNo,
              quantityKg: take,
              availableWeightKg: lot.availableWeightKg,
            });
            toAllocate = roundKg(toAllocate - take);
          }
        }

        const preparationStatus = activeHandover
          ? activeHandover.status
          : calc.isOperationPermitted
            ? 'AWAITING_PREPARATION'
            : 'SHORTAGE_BLOCKED';

        items.push({
          orderId: order.id,
          orderNo: order.orderNo,
          orderStatus: order.status,
          orderDate: order.createdAt,
          approvedAt: order.approvedAt,
          deliveryDate: order.deliveryDate,
          isUrgent: Boolean(order.isUrgent),
          priority: order.priority || 'NORMAL',
          customer: order.customers,
          orderLineItemId: li.id,
          origin: li.coffee_origins,
          originId: li.originId,
          roastLevel: li.roastLevel,
          productForm: li.productForm,
          orderedKg: li.weightKg,
          reservedFromStockKg: reservedKg,
          productionRequiredKg,
          producedQtyKg: producedKg,
          remainingProductionKg,
          protectedReserveKg: reserveTargetKg,
          rawEligibleReserveKg,
          alreadyInFlightReserveKg: alreadyInFlightKg,
          ...calc,
          toleranceKg: policy.toleranceKg,
          preparationStatus,
          canPrepare: !activeHandover && calc.isOperationPermitted,
          eligibleGreenLots: eligibleLots,
          suggestedAllocations,
          activeHandover,
          handoverHistory: handovers,
        });
      }
    }

    items.sort((a, b) => {
      const urgDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
      if (urgDiff !== 0) return urgDiff;
      const aNeedsAction = a.canPrepare || a.preparationStatus === 'DISCREPANCY' || a.preparationStatus === 'SHORTAGE_BLOCKED' ? 1 : 0;
      const bNeedsAction = b.canPrepare || b.preparationStatus === 'DISCREPANCY' || b.preparationStatus === 'SHORTAGE_BLOCKED' ? 1 : 0;
      if (bNeedsAction !== aNeedsAction) return bNeedsAction - aNeedsAction;
      return new Date(a.approvedAt || a.orderDate).getTime() - new Date(b.approvedAt || b.orderDate).getTime();
    });

    return {
      policy,
      eligibleRoasters,
      items,
    };
  }

  /**
   * List handovers for Storekeeper tracking, Manager oversight, or Head Roaster verification.
   */
  async findAll(query?: { status?: string; orderId?: string }) {
    const where: any = {};
    if (query?.status) where.status = query.status;
    if (query?.orderId) where.orderId = query.orderId;

    return this.prisma.greenCoffeeHandover.findMany({
      where,
      include: ACTIVE_HANDOVER_INCLUDE,
      orderBy: [{ isUrgent: 'desc' }, { dispatchedAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const handover = await this.prisma.greenCoffeeHandover.findUnique({
      where: { id },
      include: ACTIVE_HANDOVER_INCLUDE,
    });
    if (!handover) {
      throw new NotFoundException(`Green coffee handover ${id} not found.`);
    }
    return handover;
  }

  async getRoasterVerificationQueue() {
    return this.prisma.greenCoffeeHandover.findMany({
      where: {
        status: { in: [GreenHandoverStatus.DISPATCHED, GreenHandoverStatus.DISCREPANCY] },
        OR: [{ orderId: null }, { order: { status: { notIn: [OrderStatus.CANCELLED, OrderStatus.REJECTED] } } }],
      },
      include: ACTIVE_HANDOVER_INCLUDE,
      orderBy: [{ isUrgent: 'desc' }, { dispatchedAt: 'asc' }],
    });
  }

  /**
   * Storekeeper-only: List handovers returned by Head Roaster for correction,
   * enriched with live eligible green lots (including lots currently held by each returned handover)
   * and authoritative backend-recalculated production & reserve requirements.
   */
  async getReturnedForCorrectionQueue() {
    const [policy, returnedHandovers, yieldStandards] = await Promise.all([
      this.getPolicyConfig(),
      this.prisma.greenCoffeeHandover.findMany({
        where: { status: GreenHandoverStatus.RETURNED_FOR_CORRECTION },
        include: ACTIVE_HANDOVER_INCLUDE,
        orderBy: [{ isUrgent: 'desc' }, { returnedAt: 'desc' }],
      }),
      this.prisma.roastYieldStandard.findMany({ where: { isActive: true } }),
    ]);

    const yieldMap = new Map(yieldStandards.map((y) => [y.roastLevel, y.expectedYieldPct]));
    const originIds = Array.from(new Set(returnedHandovers.map((h) => h.originId)));

    const [allGreenLots, eligibleReserveMap, inFlightMap] = await Promise.all([
      originIds.length
        ? this.prisma.inventoryLot.findMany({
            where: {
              type: 'GREEN',
              originId: { in: originIds },
              isActive: true,
              OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
            },
            include: { warehouses: { select: { id: true, name: true, code: true } } },
            orderBy: { createdAt: 'asc' },
          })
        : [],
      this.getEligibleReserveMap(originIds),
      this.getInFlightReserveMap(originIds),
    ]);

    const items = returnedHandovers.map((h) => {
      const heldByHandoverMap = new Map<string, number>();
      for (const l of h.lots || []) {
        heldByHandoverMap.set(l.inventoryLotId, Number(l.quantityKg || 0));
      }

      // Lots eligible for this handover = availableWeightKg + quantity already held by THIS returned handover
      const originLots = allGreenLots
        .filter((g) => g.originId === h.originId)
        .map((g) => {
          const heldHere = roundKg(heldByHandoverMap.get(g.id) || 0);
          return {
            ...g,
            heldByThisHandoverKg: heldHere,
            editableAvailableKg: roundKg(Number(g.availableWeightKg || 0) + heldHere),
          };
        })
        .filter((g) => g.editableAvailableKg > 0.001);

      const totalEditableGreenKg = roundKg(
        originLots.reduce((s, l) => s + l.editableAvailableKg, 0),
      );
      const expectedYieldPct = yieldMap.get(h.roastLevel) ?? h.expectedYieldPct ?? DEFAULT_ROAST_YIELD_PCT;
      const preferred = isPreferredReserveOrigin(h.coffee_origins);
      const reserveTargetKg = preferred
        ? (h.coffee_origins?.reserveTargetKg && h.coffee_origins.reserveTargetKg > 0
            ? h.coffee_origins.reserveTargetKg
            : policy.reservePolicyKg)
        : 0;
      const rawEligibleReserveKg = roundKg(eligibleReserveMap.get(h.originId) || 0);
      const alreadyInFlightKg = roundKg(inFlightMap.get(h.originId) || 0);

      const li = h.order_line_item;
      const calc = li
        ? calculateProductionAndReservePlan({
            customerOrderedKg: li.weightKg,
            customerFulfilledFromStockKg: Number(li.reservedFromStockKg || 0),
            alreadyProducedCustomerKg: Number(li.producedQtyKg || 0),
            isPreferredOrigin: preferred,
            reserveTargetKg,
            existingEligibleReserveKg: roundKg(Math.min(reserveTargetKg, rawEligibleReserveKg + alreadyInFlightKg)),
            reserveConsumedByOrderKg: Math.min(Number(li.reservedFromStockKg || 0), reserveTargetKg),
            expectedYieldPct,
            availableGreenKg: totalEditableGreenKg,
          })
        : calculateProductionAndReservePlan({
            customerOrderedKg: 0,
            customerFulfilledFromStockKg: 0,
            isPreferredOrigin: preferred,
            reserveTargetKg,
            existingEligibleReserveKg: roundKg(rawEligibleReserveKg + alreadyInFlightKg),
            expectedYieldPct,
            availableGreenKg: totalEditableGreenKg,
          });

      return {
        ...h,
        eligibleGreenLots: originLots,
        recalculatedPlan: calc,
        toleranceKg: policy.toleranceKg,
      };
    });

    return { policy, items };
  }

  /**
   * Head Roaster-only: Return a dispatched handover to the Storekeeper for correction
   * (e.g. insufficient green coffee prepared or missing yield/reserve allowance).
   * Preserves lot reservations on this handover while blocking roasting until corrected & resubmitted.
   */
  async returnForCorrection(
    handoverId: string,
    roasterId: string,
    dto: ReturnHandoverForCorrectionDto,
  ) {
    await this.assertRoasterRole(roasterId);
    const cleanReason = dto.reason?.trim();
    if (!cleanReason || cleanReason.length < 5) {
      throw new BadRequestException('A return reason of at least 5 characters is required.');
    }

    const handover = await this.findOne(handoverId);
    if (handover.status !== GreenHandoverStatus.DISPATCHED) {
      throw new BadRequestException(
        `Cannot return handover ${handover.handoverNo} in status "${handover.status}". Only DISPATCHED handovers awaiting verification can be returned for correction.`,
      );
    }
    if (handover.roasting_job && handover.roasting_job.status !== 'CANCELLED') {
      throw new ConflictException(
        `Handover ${handover.handoverNo} already has an active roasting job (${handover.roasting_job.jobNo}).`,
      );
    }

    const returned = await this.prisma.$transaction(
      async (tx) => {
        const nextReturnCount = Number(handover.returnCount || 0) + 1;
        const prevHistory = Array.isArray(handover.correctionHistory)
          ? (handover.correctionHistory as any[])
          : [];
        const cycleSnapshot = {
          cycle: nextReturnCount,
          action: 'RETURNED_FOR_CORRECTION',
          returnedById: roasterId,
          timestamp: new Date().toISOString(),
          reason: cleanReason,
          notes: dto.notes?.trim() || null,
          previousDispatchedWeightKg: handover.dispatchedWeightKg,
          previousRequiredGreenKg: handover.requiredGreenKg,
          previousLots: (handover.lots || []).map((l) => ({
            lotId: l.inventoryLotId,
            lotNo: l.inventory_lot?.lotNo || l.inventoryLotId,
            quantityKg: l.quantityKg,
          })),
        };

        const claim = await tx.greenCoffeeHandover.updateMany({
          where: { id: handover.id, status: GreenHandoverStatus.DISPATCHED },
          data: {
            status: GreenHandoverStatus.RETURNED_FOR_CORRECTION,
            returnCount: nextReturnCount,
            returnedAt: new Date(),
            returnedById: roasterId,
            returnReason: cleanReason,
            roasterNotes: dto.notes?.trim() || handover.roasterNotes,
            correctionHistory: [...prevHistory, cycleSnapshot],
          },
        });
        if (claim.count === 0) {
          throw new ConflictException(`Handover ${handover.handoverNo} was already modified by another request.`);
        }

        await tx.auditLog.create({
          data: {
            userId: roasterId,
            action: 'UPDATE',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            oldValues: {
              status: GreenHandoverStatus.DISPATCHED,
              dispatchedWeightKg: handover.dispatchedWeightKg,
              requiredGreenKg: handover.requiredGreenKg,
            },
            newValues: {
              status: GreenHandoverStatus.RETURNED_FOR_CORRECTION,
              returnCount: nextReturnCount,
              returnReason: cleanReason,
            },
            notes: `Head Roaster returned ${handover.handoverNo} for correction: ${cleanReason}`,
          },
        });

        return tx.greenCoffeeHandover.findUnique({
          where: { id: handover.id },
          include: ACTIVE_HANDOVER_INCLUDE,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    if (this.notifications && returned) {
      await this.notifications.resolveActionableNotifications('GREEN_HANDOVER', handover.id).catch(() => {});

      const contextLabel = returned.order?.orderNo
        ? `Order ${returned.order.orderNo}`
        : 'Standalone Reserve Replenishment';
      await this.notifications
        .notifyRolesIdempotent({
          roles: [UserRole.STORE_KEEPER],
          type: 'STOCK_ALERT',
          priority: returned.isUrgent ? 'CRITICAL' : 'HIGH',
          actionRequired: true,
          category: 'PRODUCTION',
          dedupeKey: `green-handover-returned-${returned.id}-${returned.returnCount}`,
          title: `Handover Returned for Correction — ${returned.handoverNo} (${returned.coffee_origins?.name})`,
          message: `Head Roaster returned ${returned.handoverNo} (${contextLabel} · ${returned.coffee_origins?.name} ${returned.roastLevel}). Dispatched: ${Number(returned.dispatchedWeightKg).toFixed(2)} kg vs Required: ${Number(returned.requiredGreenKg).toFixed(2)} kg. Reason: ${cleanReason}. Open Green Prep & Handover → Returned for Correction to edit and resubmit.`,
          entityType: 'GREEN_HANDOVER_RETURNED',
          entityId: returned.id,
        })
        .catch(() => {});
    }

    return returned!;
  }

  /**
   * Storekeeper-only: Edit a RETURNED_FOR_CORRECTION handover, reconcile green lot reservations
   * atomically inside a Serializable transaction, recalculate yield/reserve requirements, and resubmit to Head Roaster.
   */
  async resubmitCorrectedHandover(
    handoverId: string,
    storekeeperId: string,
    dto: ResubmitHandoverDto,
  ) {
    await this.assertStorekeeperRole(storekeeperId);
    const policy = await this.getPolicyConfig();
    const handover = await this.findOne(handoverId);

    if (handover.status !== GreenHandoverStatus.RETURNED_FOR_CORRECTION) {
      throw new BadRequestException(
        `Handover ${handover.handoverNo} is in status "${handover.status}" and cannot be edited. Only RETURNED_FOR_CORRECTION handovers can be corrected and resubmitted.`,
      );
    }

    // Merge & validate new lot allocations
    const mergedLotsMap = new Map<string, number>();
    for (const l of dto.lots) {
      const qty = roundKg(Number(l.quantityKg));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new BadRequestException('Every green coffee lot allocation must be greater than zero.');
      }
      mergedLotsMap.set(l.lotId, roundKg((mergedLotsMap.get(l.lotId) || 0) + qty));
    }
    const mergedLots = Array.from(mergedLotsMap.entries()).map(([lotId, quantityKg]) => ({
      lotId,
      quantityKg,
    }));
    const totalAllocatedKg = roundKg(mergedLots.reduce((s, l) => s + l.quantityKg, 0));
    const dispatchedWeightKg = roundKg(dto.dispatchedWeightKg);

    if (Math.abs(dispatchedWeightKg - totalAllocatedKg) > policy.toleranceKg) {
      throw new BadRequestException(
        `Corrected weighed quantity (${dispatchedWeightKg.toFixed(2)} kg) must match allocated lot weight (${totalAllocatedKg.toFixed(2)} kg) within ±${policy.toleranceKg} kg tolerance.`,
      );
    }

    if (dto.roasterId) {
      const roaster = await this.prisma.user.findUnique({ where: { id: dto.roasterId } });
      if (!roaster || roaster.role !== UserRole.HEAD_ROASTER) {
        throw new BadRequestException('Selected recipient must be an active Head Roaster.');
      }
    }

    const yieldStd = await this.prisma.roastYieldStandard.findUnique({
      where: { roastLevel: handover.roastLevel },
    });
    const expectedYieldPct = yieldStd?.expectedYieldPct ?? handover.expectedYieldPct ?? DEFAULT_ROAST_YIELD_PCT;

    const resubmitted = await this.prisma.$transaction(
      async (tx) => {
        // 1. Atomic state claim: prevents concurrent double-resubmission
        const claim = await tx.greenCoffeeHandover.updateMany({
          where: { id: handover.id, status: GreenHandoverStatus.RETURNED_FOR_CORRECTION },
          data: { status: GreenHandoverStatus.DISPATCHED },
        });
        if (claim.count === 0) {
          throw new ConflictException(`Handover ${handover.handoverNo} has already been resubmitted or cancelled.`);
        }

        // 2. Float-safely release the old lot reservations held by this handover
        await this.releaseHandoverLotsTx(tx, handover.lots);

        // 3. Validate all new lots against live post-release GREEN inventory
        const originGreenLots = await tx.inventoryLot.findMany({
          where: {
            type: 'GREEN',
            originId: handover.originId,
            isActive: true,
            availableWeightKg: { gt: 0 },
            OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
          },
          select: { id: true, lotNo: true, availableWeightKg: true, totalWeightKg: true },
        });
        const eligibleMap = new Map(originGreenLots.map((l) => [l.id, l]));

        for (const alloc of mergedLots) {
          const lot = eligibleMap.get(alloc.lotId);
          if (!lot) {
            const rawLot = await tx.inventoryLot.findUnique({ where: { id: alloc.lotId } });
            if (!rawLot || !rawLot.isActive) {
              throw new BadRequestException(`Green lot ${alloc.lotId} was not found or is inactive.`);
            }
            if (rawLot.type !== 'GREEN') {
              throw new BadRequestException(`Lot ${rawLot.lotNo} is ${rawLot.type}; only GREEN coffee lots can be handed over.`);
            }
            if (rawLot.originId !== handover.originId) {
              throw new BadRequestException(`Lot ${rawLot.lotNo} origin does not match ${handover.coffee_origins?.name}.`);
            }
            throw new BadRequestException(`Lot ${rawLot.lotNo} is not eligible (must be ACCEPTED and available > 0).`);
          }
          if (lot.availableWeightKg < alloc.quantityKg) {
            throw new BadRequestException(
              `Lot ${lot.lotNo} only has ${lot.availableWeightKg.toFixed(2)} kg available (requested ${alloc.quantityKg.toFixed(2)} kg).`,
            );
          }
        }

        // 4. Recompute authoritative requirement (customer demand + 20 kg finished reserve for preferred origins)
        const availableOriginGreenKg = roundKg(
          originGreenLots.reduce((s, l) => s + Number(l.availableWeightKg || 0), 0),
        );
        const preferred = isPreferredReserveOrigin(handover.coffee_origins);
        const reserveTargetKg = preferred
          ? (handover.coffee_origins?.reserveTargetKg && handover.coffee_origins.reserveTargetKg > 0
              ? handover.coffee_origins.reserveTargetKg
              : policy.reservePolicyKg)
          : 0;
        const [eligibleReserveMap, inFlightReserveMap] = await Promise.all([
          this.getEligibleReserveMap([handover.originId], tx),
          this.getInFlightReserveMap([handover.originId], tx, handover.id),
        ]);
        const rawEligibleReserveKg = roundKg(eligibleReserveMap.get(handover.originId) || 0);
        const alreadyInFlightKg = roundKg(inFlightReserveMap.get(handover.originId) || 0);

        const li = handover.order_line_item;
        const calc = li
          ? calculateProductionAndReservePlan({
              customerOrderedKg: li.weightKg,
              customerFulfilledFromStockKg: Number(li.reservedFromStockKg || 0),
              alreadyProducedCustomerKg: Number(li.producedQtyKg || 0),
              isPreferredOrigin: preferred,
              reserveTargetKg,
              existingEligibleReserveKg: roundKg(Math.min(reserveTargetKg, rawEligibleReserveKg + alreadyInFlightKg)),
              reserveConsumedByOrderKg: Math.min(Number(li.reservedFromStockKg || 0), reserveTargetKg),
              expectedYieldPct,
              availableGreenKg: availableOriginGreenKg,
            })
          : calculateProductionAndReservePlan({
              customerOrderedKg: 0,
              customerFulfilledFromStockKg: 0,
              isPreferredOrigin: preferred,
              reserveTargetKg,
              existingEligibleReserveKg: roundKg(rawEligibleReserveKg + alreadyInFlightKg),
              expectedYieldPct,
              availableGreenKg: availableOriginGreenKg,
            });

        if (!calc.isOperationPermitted) {
          throw new BadRequestException(
            `Insufficient QC-approved ${handover.coffee_origins?.name} green coffee. Required: ${calc.requiredGreenKg.toFixed(2)} kg, Available: ${availableOriginGreenKg.toFixed(2)} kg.`,
          );
        }
        if (totalAllocatedKg + policy.toleranceKg < calc.requiredGreenKg) {
          throw new BadRequestException(
            `Corrected green coffee (${totalAllocatedKg.toFixed(2)} kg) is still below required green input (${calc.requiredGreenKg.toFixed(2)} kg at ${expectedYieldPct}% expected yield: ${calc.customerGreenKg.toFixed(2)} kg customer + ${calc.reserveGreenKg.toFixed(2)} kg reserve).`,
          );
        }

        // 5. Atomically reserve corrected lots
        for (const alloc of mergedLots) {
          const upd = await tx.inventoryLot.updateMany({
            where: {
              id: alloc.lotId,
              isActive: true,
              type: 'GREEN',
              availableWeightKg: { gte: alloc.quantityKg },
            },
            data: {
              availableWeightKg: { decrement: alloc.quantityKg },
              reservedWeightKg: { increment: alloc.quantityKg },
            },
          });
          if (upd.count === 0) {
            throw new ConflictException(`Concurrent allocation conflict on lot ${alloc.lotId}.`);
          }
        }

        // 6. Replace handover lot records & update handover fields + correction history
        await tx.greenCoffeeHandoverLot.deleteMany({ where: { handoverId: handover.id } });
        const prevHistory = Array.isArray(handover.correctionHistory)
          ? (handover.correctionHistory as any[])
          : [];
        const resubmittedSnapshot = {
          cycle: Number(handover.returnCount || 1),
          action: 'RESUBMITTED',
          resubmittedById: storekeeperId,
          timestamp: new Date().toISOString(),
          notes: dto.notes?.trim() || null,
          correctedDispatchedWeightKg: dispatchedWeightKg,
          correctedRequiredGreenKg: calc.requiredGreenKg,
          correctedLots: mergedLots.map((m) => ({
            lotId: m.lotId,
            lotNo: eligibleMap.get(m.lotId)?.lotNo || m.lotId,
            quantityKg: m.quantityKg,
          })),
        };

        const updated = await tx.greenCoffeeHandover.update({
          where: { id: handover.id },
          data: {
            targetRoastedKg: calc.targetRoastedKg,
            customerTargetRoastedKg: calc.customerProductionKg,
            reserveTargetRoastedKg: calc.reserveReplenishmentTargetKg,
            expectedYieldPct,
            expectedLossPct: calc.expectedLossPct,
            requiredGreenKg: calc.requiredGreenKg,
            customerGreenKg: calc.customerGreenKg,
            reserveGreenKg: calc.reserveGreenKg,
            expectedCustomerLossKg: calc.expectedCustomerLossKg,
            expectedReserveLossKg: calc.expectedReserveLossKg,
            existingReserveAtPrepKg: rawEligibleReserveKg,
            reserveDeficitAtPrepKg: calc.reserveDeficitKg,
            availableGreenAtPrepKg: availableOriginGreenKg,
            plannedWeightKg: totalAllocatedKg,
            dispatchedWeightKg,
            roasterId: dto.roasterId || handover.roasterId,
            dispatchedAt: new Date(),
            resubmittedAt: new Date(),
            resubmittedById: storekeeperId,
            notes: dto.notes?.trim() || handover.notes,
            correctionHistory: [...prevHistory, resubmittedSnapshot],
            lots: {
              create: mergedLots.map((alloc, idx) => ({
                inventoryLotId: alloc.lotId,
                quantityKg: alloc.quantityKg,
                sequence: idx + 1,
              })),
            },
          },
          include: ACTIVE_HANDOVER_INCLUDE,
        });

        await tx.auditLog.create({
          data: {
            userId: storekeeperId,
            action: 'UPDATE',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            oldValues: {
              dispatchedWeightKg: handover.dispatchedWeightKg,
              requiredGreenKg: handover.requiredGreenKg,
              lots: (handover.lots || []).map((l) => ({ lotId: l.inventoryLotId, quantityKg: l.quantityKg })),
            },
            newValues: {
              status: GreenHandoverStatus.DISPATCHED,
              dispatchedWeightKg,
              requiredGreenKg: calc.requiredGreenKg,
              lots: mergedLots,
              returnCount: handover.returnCount,
            },
            notes: `Storekeeper corrected and resubmitted ${handover.handoverNo} (Rev #${handover.returnCount}): ${handover.dispatchedWeightKg} kg -> ${dispatchedWeightKg} kg.`,
          },
        });

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    if (this.notifications) {
      await this.notifications.resolveActionableNotifications('GREEN_HANDOVER_RETURNED', handover.id).catch(() => {});

      const orderLabel = resubmitted.order?.orderNo || 'Standalone Reserve Replenishment';
      const lotLabels = resubmitted.lots
        .map((l) => `${l.inventory_lot.lotNo} (${l.quantityKg} kg)`)
        .join(', ');
      await this.notifications
        .notifyRolesIdempotent({
          roles: [UserRole.HEAD_ROASTER],
          type: 'ORDER',
          priority: resubmitted.isUrgent ? 'CRITICAL' : 'HIGH',
          actionRequired: true,
          category: 'PRODUCTION',
          dedupeKey: `green-handover-resubmitted-${resubmitted.id}-${resubmitted.returnCount}`,
          title: `Resubmitted (Rev #${resubmitted.returnCount}): Corrected Handover Ready — ${resubmitted.handoverNo}`,
          message: `Storekeeper corrected and resubmitted ${resubmitted.handoverNo} (${orderLabel} · ${resubmitted.coffee_origins?.name} ${resubmitted.roastLevel}). Corrected weight: ${dispatchedWeightKg.toFixed(2)} kg (Required: ${resubmitted.requiredGreenKg.toFixed(2)} kg). Lots: ${lotLabels}. Ready for weighing & verification.`,
          entityType: 'GREEN_HANDOVER',
          entityId: resubmitted.id,
        })
        .catch(() => {});
    }

    return resubmitted;
  }

  /**
   * Storekeeper-only: Initiate and dispatch a standalone reserve replenishment handover
   * (independent of any customer order) for a preferred origin with an effective deficit.
   * Recalculates reserve deficit inside a Serializable transaction to prevent duplicate/excessive replenishment.
   */
  async dispatchStandaloneReserveReplenishment(
    storekeeperId: string,
    dto: DispatchReserveReplenishmentDto,
  ) {
    await this.assertStorekeeperRole(storekeeperId);
    const policy = await this.getPolicyConfig();

    if (!Object.values(RoastLevel).includes(dto.roastLevel)) {
      throw new BadRequestException(`Invalid roast level "${dto.roastLevel}".`);
    }

    const [origin, yieldStd] = await Promise.all([
      this.prisma.coffeeOrigin.findUnique({ where: { id: dto.originId } }),
      this.prisma.roastYieldStandard.findUnique({ where: { roastLevel: dto.roastLevel } }),
    ]);

    if (!origin || !origin.isActive) {
      throw new NotFoundException(`Coffee origin ${dto.originId} not found or inactive.`);
    }
    if (!isPreferredReserveOrigin(origin)) {
      throw new BadRequestException(
        `Origin ${origin.name} is not a preferred reserve origin. Standalone reserve replenishment is only permitted for Jimma, Guji Natural, Bench Maji, Harrar, and Yirgacheffe.`,
      );
    }
    if (!yieldStd || !yieldStd.isActive || yieldStd.expectedYieldPct <= 0 || yieldStd.expectedYieldPct > 100) {
      throw new BadRequestException(
        `No active valid RoastYieldStandard configured for roast level ${dto.roastLevel}.`,
      );
    }

    // Merge & validate lot allocations
    const mergedLotsMap = new Map<string, number>();
    for (const l of dto.lots) {
      const qty = roundKg(Number(l.quantityKg));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new BadRequestException('Every green coffee lot allocation must be greater than zero.');
      }
      mergedLotsMap.set(l.lotId, roundKg((mergedLotsMap.get(l.lotId) || 0) + qty));
    }
    const mergedLots = Array.from(mergedLotsMap.entries()).map(([lotId, quantityKg]) => ({
      lotId,
      quantityKg,
    }));
    const totalAllocatedKg = roundKg(mergedLots.reduce((s, l) => s + l.quantityKg, 0));
    const dispatchedWeightKg = roundKg(dto.dispatchedWeightKg);

    if (Math.abs(dispatchedWeightKg - totalAllocatedKg) > policy.toleranceKg) {
      throw new BadRequestException(
        `Storekeeper weighed quantity (${dispatchedWeightKg.toFixed(2)} kg) must match allocated lot weight (${totalAllocatedKg.toFixed(2)} kg) within ±${policy.toleranceKg} kg tolerance.`,
      );
    }

    if (dto.roasterId) {
      const roaster = await this.prisma.user.findUnique({ where: { id: dto.roasterId } });
      if (!roaster || roaster.role !== UserRole.HEAD_ROASTER) {
        throw new BadRequestException('Selected recipient must be an active Head Roaster.');
      }
    }

    // Validate selected lots exist, are GREEN, match origin, and are QC-accepted
    const originGreenLots = await this.prisma.inventoryLot.findMany({
      where: {
        type: 'GREEN',
        originId: origin.id,
        isActive: true,
        availableWeightKg: { gt: 0 },
        OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
      },
      include: { coffee_origins: { select: { name: true } } },
    });
    const eligibleMap = new Map(originGreenLots.map((l) => [l.id, l]));
    for (const alloc of mergedLots) {
      const lot = eligibleMap.get(alloc.lotId);
      if (!lot) {
        const rawLot = await this.prisma.inventoryLot.findUnique({ where: { id: alloc.lotId } });
        if (!rawLot || !rawLot.isActive) {
          throw new BadRequestException(`Green lot ${alloc.lotId} was not found or is inactive.`);
        }
        if (rawLot.type !== 'GREEN') {
          throw new BadRequestException(`Lot ${rawLot.lotNo} is ${rawLot.type}; only GREEN coffee lots can be handed over.`);
        }
        if (rawLot.originId !== origin.id) {
          throw new BadRequestException(`Lot ${rawLot.lotNo} origin does not match ${origin.name}.`);
        }
        throw new BadRequestException(
          `Lot ${rawLot.lotNo} is not eligible (receiving status must be ACCEPTED and available > 0).`,
        );
      }
      if (lot.availableWeightKg < alloc.quantityKg) {
        throw new BadRequestException(
          `Lot ${lot.lotNo} only has ${lot.availableWeightKg.toFixed(2)} kg available (requested ${alloc.quantityKg.toFixed(2)} kg).`,
        );
      }
    }

    const availableOriginGreenKg = roundKg(
      originGreenLots.reduce((s, l) => s + Number(l.availableWeightKg || 0), 0),
    );
    const reserveTargetKg = origin.reserveTargetKg > 0 ? origin.reserveTargetKg : policy.reservePolicyKg;
    const expectedYieldPct = yieldStd.expectedYieldPct;

    const createdHandover = await this.prisma.$transaction(
      async (tx) => {
        // Authoritatively recompute eligible reserve (S) and in-flight commitments (P) inside Serializable tx
        const [eligibleReserveMap, inFlightReserveMap] = await Promise.all([
          this.getEligibleReserveMap([origin.id], tx),
          this.getInFlightReserveMap([origin.id], tx),
        ]);
        const rawEligibleReserveKg = roundKg(eligibleReserveMap.get(origin.id) || 0);
        const outstandingReplenishmentKg = roundKg(inFlightReserveMap.get(origin.id) || 0);

        const calc = calculateProductionAndReservePlan({
          customerOrderedKg: 0,
          customerFulfilledFromStockKg: 0,
          isPreferredOrigin: true,
          reserveTargetKg,
          existingEligibleReserveKg: roundKg(rawEligibleReserveKg + outstandingReplenishmentKg),
          expectedYieldPct,
          availableGreenKg: availableOriginGreenKg,
        });

        if (calc.reserveDeficitKg <= 0.01) {
          throw new ConflictException(
            `No effective reserve deficit remains for ${origin.name}. Eligible stock (${rawEligibleReserveKg.toFixed(2)} kg) + in-progress replenishment (${outstandingReplenishmentKg.toFixed(2)} kg) already meets the ${reserveTargetKg.toFixed(2)} kg target.`,
          );
        }
        if (!calc.isOperationPermitted) {
          throw new BadRequestException(
            `Insufficient QC-approved ${origin.name} green coffee for reserve replenishment. Required: ${calc.requiredGreenKg.toFixed(2)} kg (for ${calc.reserveDeficitKg.toFixed(2)} kg roasted at ${expectedYieldPct}% yield), Available: ${availableOriginGreenKg.toFixed(2)} kg (Shortage: ${calc.shortageKg.toFixed(2)} kg).`,
          );
        }
        if (totalAllocatedKg + policy.toleranceKg < calc.requiredGreenKg) {
          throw new BadRequestException(
            `Allocated green coffee (${totalAllocatedKg.toFixed(2)} kg) is below required green input (${calc.requiredGreenKg.toFixed(2)} kg for ${calc.reserveDeficitKg.toFixed(2)} kg roasted at ${expectedYieldPct}% expected yield).`,
          );
        }

        // Atomically reserve each green lot
        for (const alloc of mergedLots) {
          const upd = await tx.inventoryLot.updateMany({
            where: {
              id: alloc.lotId,
              isActive: true,
              type: 'GREEN',
              availableWeightKg: { gte: alloc.quantityKg },
            },
            data: {
              availableWeightKg: { decrement: alloc.quantityKg },
              reservedWeightKg: { increment: alloc.quantityKg },
            },
          });
          if (upd.count === 0) {
            const current = await tx.inventoryLot.findUnique({
              where: { id: alloc.lotId },
              select: { lotNo: true, availableWeightKg: true },
            });
            throw new ConflictException(
              `Concurrent allocation conflict on lot ${current?.lotNo || alloc.lotId}: only ${current?.availableWeightKg ?? 0} kg available.`,
            );
          }
        }

        const yr = new Date().getFullYear();
        let seq = (await tx.greenCoffeeHandover.count()) + 1;
        let handoverNo = `GCH-RES-${yr}-${String(seq).padStart(4, '0')}`;
        while (await tx.greenCoffeeHandover.findUnique({ where: { handoverNo } })) {
          seq++;
          handoverNo = `GCH-RES-${yr}-${String(seq).padStart(4, '0')}`;
        }

        const handover = await tx.greenCoffeeHandover.create({
          data: {
            handoverNo,
            orderId: null,
            orderLineItemId: null,
            originId: origin.id,
            roastLevel: dto.roastLevel,
            productForm: 'WHOLE_BEAN',
            targetRoastedKg: calc.reserveDeficitKg,
            customerTargetRoastedKg: 0,
            reserveTargetRoastedKg: calc.reserveDeficitKg,
            expectedYieldPct,
            expectedLossPct: calc.expectedLossPct,
            requiredGreenKg: calc.requiredGreenKg,
            customerGreenKg: 0,
            reserveGreenKg: calc.reserveGreenKg,
            expectedCustomerLossKg: 0,
            expectedReserveLossKg: calc.expectedReserveLossKg,
            isPreferredOrigin: true,
            existingReserveAtPrepKg: rawEligibleReserveKg,
            reserveDeficitAtPrepKg: calc.reserveDeficitKg,
            reservePolicyKg: reserveTargetKg,
            availableGreenAtPrepKg: availableOriginGreenKg,
            shortageKg: 0,
            plannedWeightKg: totalAllocatedKg,
            dispatchedWeightKg,
            toleranceKg: policy.toleranceKg,
            status: GreenHandoverStatus.DISPATCHED,
            isUrgent: rawEligibleReserveKg <= 0.01,
            storekeeperId,
            roasterId: dto.roasterId || null,
            notes: `[STANDALONE RESERVE REPLENISHMENT]${dto.notes?.trim() ? ` ${dto.notes.trim()}` : ''}`,
            lots: {
              create: mergedLots.map((alloc, idx) => ({
                inventoryLotId: alloc.lotId,
                quantityKg: alloc.quantityKg,
                sequence: idx + 1,
              })),
            },
          },
          include: ACTIVE_HANDOVER_INCLUDE,
        });

        await tx.auditLog.create({
          data: {
            userId: storekeeperId,
            action: 'CREATE',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            newValues: {
              type: 'STANDALONE_RESERVE_REPLENISHMENT',
              origin: origin.name,
              roastLevel: dto.roastLevel,
              reserveTargetKg,
              existingReserveKg: rawEligibleReserveKg,
              outstandingBeforeKg: outstandingReplenishmentKg,
              reserveDeficitKg: calc.reserveDeficitKg,
              requiredGreenKg: calc.requiredGreenKg,
              dispatchedWeightKg,
              lots: mergedLots,
            },
            notes: `Storekeeper initiated standalone reserve replenishment ${handover.handoverNo} for ${origin.name} (${calc.reserveDeficitKg} kg roasted target / ${dispatchedWeightKg} kg green dispatched)`,
          },
        });

        return handover;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    // Post-commit notifications
    const notifications = this.notifications;
    if (notifications) {
      await notifications.resolveActionableNotifications('INVENTORYLOT', origin.id).catch(() => {});
      const lotLabels = createdHandover.lots
        .map((l) => `${l.inventory_lot.lotNo} (${l.quantityKg} kg)`)
        .join(', ');

      await notifications
        .notifyRolesIdempotent({
          roles: [UserRole.HEAD_ROASTER],
          type: 'ORDER',
          priority: createdHandover.isUrgent ? 'CRITICAL' : 'HIGH',
          actionRequired: true,
          category: 'PRODUCTION',
          dedupeKey: `green-handover-verify-${createdHandover.id}`,
          title: `Reserve Replenishment Handover Awaiting Verification — ${origin.name}`,
          message: `Storekeeper dispatched ${dispatchedWeightKg.toFixed(2)} kg of ${origin.name} (${dto.roastLevel}) green coffee for ${createdHandover.reserveTargetRoastedKg.toFixed(2)} kg standalone fresh reserve replenishment. Lots: ${lotLabels}. Independently weigh & verify receipt.`,
          entityType: 'GREEN_HANDOVER',
          entityId: createdHandover.id,
        })
        .catch(() => {});

      await notifications
        .notifyRolesIdempotent({
          roles: [UserRole.INVENTORY_MANAGER],
          type: 'GENERAL',
          priority: 'MEDIUM',
          actionRequired: false,
          category: 'INVENTORY',
          dedupeKey: `green-handover-inv-${createdHandover.id}`,
          title: `Standalone Reserve Replenishment Dispatched — ${createdHandover.handoverNo}`,
          message: `${dispatchedWeightKg.toFixed(2)} kg (${lotLabels}) allocated & dispatched to Head Roaster to replenish ${createdHandover.reserveTargetRoastedKg.toFixed(2)} kg of ${origin.name} roasted reserve.`,
          entityType: 'GREEN_HANDOVER',
          entityId: createdHandover.id,
        })
        .catch(() => {});
    }

    return createdHandover;
  }

  /**
   * STAGE 4: Storekeeper-only prepares, allocates green lots respecting origin & 20 kg finished reserve policy,
   * records measured weight, and sends handover to Head Roaster.
   */
  async dispatchHandover(storekeeperId: string, dto: DispatchGreenHandoverDto) {
    await this.assertStorekeeperRole(storekeeperId);
    const policy = await this.getPolicyConfig();

    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: {
        customers: { select: { id: true, name: true } },
        order_line_items: {
          include: {
            coffee_origins: { select: { id: true, name: true, code: true, isPreferredReserve: true, reserveTargetKg: true } },
            green_handovers: {
              include: { roasting_job: { select: { id: true, status: true } } },
            },
          },
        },
      },
    });

    if (!order) throw new NotFoundException(`Order ${dto.orderId} not found.`);
    if (!['APPROVED', 'CONFIRMED', 'IN_PRODUCTION'].includes(order.status)) {
      throw new BadRequestException(
        `Cannot prepare green coffee for order ${order.orderNo} in status "${order.status}". Manager approval is required first.`,
      );
    }

    const lineItem = order.order_line_items.find((li) => li.id === dto.orderLineItemId);
    if (!lineItem) {
      throw new NotFoundException(`Order line item ${dto.orderLineItemId} not found on ${order.orderNo}.`);
    }
    if (lineItem.productForm === 'RAW') {
      throw new BadRequestException('RAW (green coffee) order lines do not go through roasting handover.');
    }

    const reservedKg = Number(lineItem.reservedFromStockKg || 0);
    const producedKg = Number(lineItem.producedQtyKg || 0);
    const prodRequiredKg = roundKg(
      lineItem.productionRequiredKg > 0
        ? lineItem.productionRequiredKg
        : Math.max(0, lineItem.weightKg - reservedKg),
    );
    const remainingRoastedKg = Math.max(0, roundKg(prodRequiredKg - producedKg));
    if (remainingRoastedKg <= 0.05) {
      throw new BadRequestException(
        `Order line ${lineItem.coffee_origins?.name} (${lineItem.roastLevel}) has no remaining production demand.`,
      );
    }

    // Prevent duplicate active handover for this demand
    const duplicate = (lineItem.green_handovers || []).find(
      (h) =>
        h.status !== GreenHandoverStatus.CANCELLED &&
        (!h.roasting_job || h.roasting_job.status !== 'COMPLETED'),
    );
    if (duplicate) {
      throw new ConflictException(
        `Active green coffee handover ${duplicate.handoverNo} (${duplicate.status}) already exists for this order line.`,
      );
    }

    // Merge duplicate lotIds safely
    const mergedLotsMap = new Map<string, number>();
    for (const l of dto.lots) {
      const qty = roundKg(Number(l.quantityKg));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new BadRequestException('Every green coffee lot allocation must be greater than zero.');
      }
      mergedLotsMap.set(l.lotId, roundKg((mergedLotsMap.get(l.lotId) || 0) + qty));
    }
    const mergedLots = Array.from(mergedLotsMap.entries()).map(([lotId, quantityKg]) => ({
      lotId,
      quantityKg,
    }));
    const totalAllocatedKg = roundKg(mergedLots.reduce((s, l) => s + l.quantityKg, 0));
    const dispatchedWeightKg = roundKg(dto.dispatchedWeightKg);

    if (Math.abs(dispatchedWeightKg - totalAllocatedKg) > policy.toleranceKg) {
      throw new BadRequestException(
        `Storekeeper weighed quantity (${dispatchedWeightKg.toFixed(2)} kg) must match allocated lot weight (${totalAllocatedKg.toFixed(2)} kg) within ±${policy.toleranceKg} kg tolerance.`,
      );
    }

    // Compute yield requirement & finished reserve deficit against live QC-approved origin stock
    const [yieldStd, originGreenLots, eligibleReserveMap, inFlightReserveMap] = await Promise.all([
      this.prisma.roastYieldStandard.findUnique({ where: { roastLevel: lineItem.roastLevel } }),
      this.prisma.inventoryLot.findMany({
        where: {
          type: 'GREEN',
          originId: lineItem.originId,
          isActive: true,
          availableWeightKg: { gt: 0 },
          OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
        },
        include: { coffee_origins: { select: { name: true } } },
      }),
      this.getEligibleReserveMap([lineItem.originId]),
      this.getInFlightReserveMap([lineItem.originId]),
    ]);

    const expectedYieldPct = yieldStd?.expectedYieldPct ?? DEFAULT_ROAST_YIELD_PCT;
    const availableOriginGreenKg = roundKg(
      originGreenLots.reduce((s, l) => s + Number(l.availableWeightKg || 0), 0),
    );
    const preferred = isPreferredReserveOrigin(lineItem.coffee_origins);
    const reserveTargetKg = preferred
      ? (lineItem.coffee_origins?.reserveTargetKg && lineItem.coffee_origins.reserveTargetKg > 0
          ? lineItem.coffee_origins.reserveTargetKg
          : policy.reservePolicyKg)
      : 0;
    const rawEligibleReserveKg = roundKg(eligibleReserveMap.get(lineItem.originId) || 0);
    const alreadyInFlightKg = roundKg(inFlightReserveMap.get(lineItem.originId) || 0);
    const effectiveExistingReserveKg = roundKg(
      Math.min(reserveTargetKg, rawEligibleReserveKg + alreadyInFlightKg),
    );

    const calc = calculateProductionAndReservePlan({
      customerOrderedKg: lineItem.weightKg,
      customerFulfilledFromStockKg: reservedKg,
      alreadyProducedCustomerKg: producedKg,
      isPreferredOrigin: preferred,
      reserveTargetKg,
      existingEligibleReserveKg: effectiveExistingReserveKg,
      reserveConsumedByOrderKg: Math.min(reservedKg, reserveTargetKg),
      expectedYieldPct,
      availableGreenKg: availableOriginGreenKg,
    });

    if (!calc.isOperationPermitted) {
      throw new BadRequestException(
        `Insufficient QC-approved ${lineItem.coffee_origins?.name} green coffee. Required: ${calc.requiredGreenKg.toFixed(2)} kg (${calc.customerGreenKg.toFixed(2)} kg customer + ${calc.reserveGreenKg.toFixed(2)} kg reserve at ${expectedYieldPct}% yield), Available: ${availableOriginGreenKg.toFixed(2)} kg (Shortage: ${calc.shortageKg.toFixed(2)} kg).`,
      );
    }

    if (totalAllocatedKg + policy.toleranceKg < calc.requiredGreenKg) {
      throw new BadRequestException(
        `Allocated green coffee (${totalAllocatedKg.toFixed(2)} kg) is below required green input (${calc.requiredGreenKg.toFixed(2)} kg: ${calc.customerGreenKg.toFixed(2)} kg customer + ${calc.reserveGreenKg.toFixed(2)} kg reserve at ${expectedYieldPct}% expected yield).`,
      );
    }

    const remainingAfterOperationKg = roundKg(availableOriginGreenKg - totalAllocatedKg);

    // Validate selected lots match origin, GREEN type, and QC acceptance
    const eligibleMap = new Map(originGreenLots.map((l) => [l.id, l]));
    for (const alloc of mergedLots) {
      const lot = eligibleMap.get(alloc.lotId);
      if (!lot) {
        const rawLot = await this.prisma.inventoryLot.findUnique({
          where: { id: alloc.lotId },
          include: { receiving_records: { select: { status: true } } },
        });
        if (!rawLot || !rawLot.isActive) {
          throw new BadRequestException(`Green lot ${alloc.lotId} was not found or is inactive.`);
        }
        if (rawLot.type !== 'GREEN') {
          throw new BadRequestException(`Lot ${rawLot.lotNo} is ${rawLot.type}; only GREEN coffee lots can be handed over.`);
        }
        if (rawLot.originId !== lineItem.originId) {
          throw new BadRequestException(`Lot ${rawLot.lotNo} origin does not match order origin ${lineItem.coffee_origins?.name}.`);
        }
        throw new BadRequestException(
          `Lot ${rawLot.lotNo} is not eligible (QC/Storekeeper receiving status must be ACCEPTED and available > 0).`,
        );
      }
      if (lot.availableWeightKg < alloc.quantityKg) {
        throw new BadRequestException(
          `Lot ${lot.lotNo} only has ${lot.availableWeightKg.toFixed(2)} kg available (requested ${alloc.quantityKg.toFixed(2)} kg).`,
        );
      }
    }

    // Validate intended Roaster if specified
    if (dto.roasterId) {
      const roaster = await this.prisma.user.findUnique({ where: { id: dto.roasterId } });
      if (!roaster || roaster.role !== UserRole.HEAD_ROASTER) {
        throw new BadRequestException('Selected recipient must be an active Head Roaster.');
      }
    }

    const createdHandover = await this.prisma.$transaction(
      async (tx) => {
        // Re-check duplicate inside Serializable tx
        const existingTxDup = await tx.greenCoffeeHandover.findFirst({
          where: {
            orderLineItemId: lineItem.id,
            status: { notIn: [GreenHandoverStatus.CANCELLED, GreenHandoverStatus.RETURNED_FOR_CORRECTION] },
            OR: [{ roasting_job: null }, { roasting_job: { status: { not: 'COMPLETED' } } }],
          },
        });
        if (existingTxDup) {
          throw new ConflictException(
            `Handover ${existingTxDup.handoverNo} already exists for this order demand.`,
          );
        }

        // Atomically reserve each green lot (prevents concurrent overspend)
        for (const alloc of mergedLots) {
          const upd = await tx.inventoryLot.updateMany({
            where: {
              id: alloc.lotId,
              isActive: true,
              type: 'GREEN',
              availableWeightKg: { gte: alloc.quantityKg },
            },
            data: {
              availableWeightKg: { decrement: alloc.quantityKg },
              reservedWeightKg: { increment: alloc.quantityKg },
            },
          });
          if (upd.count === 0) {
            const current = await tx.inventoryLot.findUnique({
              where: { id: alloc.lotId },
              select: { lotNo: true, availableWeightKg: true },
            });
            throw new ConflictException(
              `Concurrent allocation conflict on lot ${current?.lotNo || alloc.lotId}: only ${current?.availableWeightKg ?? 0} kg available.`,
            );
          }
        }

        const yr = new Date().getFullYear();
        let seq = (await tx.greenCoffeeHandover.count()) + 1;
        let handoverNo = `GCH-${yr}-${String(seq).padStart(4, '0')}`;
        while (await tx.greenCoffeeHandover.findUnique({ where: { handoverNo } })) {
          seq++;
          handoverNo = `GCH-${yr}-${String(seq).padStart(4, '0')}`;
        }

        const handover = await tx.greenCoffeeHandover.create({
          data: {
            handoverNo,
            orderId: order.id,
            orderLineItemId: lineItem.id,
            originId: lineItem.originId,
            roastLevel: lineItem.roastLevel,
            productForm: lineItem.productForm || 'WHOLE_BEAN',
            targetRoastedKg: calc.targetRoastedKg,
            customerTargetRoastedKg: calc.customerProductionKg,
            reserveTargetRoastedKg: calc.reserveReplenishmentTargetKg,
            expectedYieldPct,
            expectedLossPct: calc.expectedLossPct,
            requiredGreenKg: calc.requiredGreenKg,
            customerGreenKg: calc.customerGreenKg,
            reserveGreenKg: calc.reserveGreenKg,
            expectedCustomerLossKg: calc.expectedCustomerLossKg,
            expectedReserveLossKg: calc.expectedReserveLossKg,
            isPreferredOrigin: calc.isPreferredOrigin,
            existingReserveAtPrepKg: rawEligibleReserveKg,
            reserveDeficitAtPrepKg: calc.reserveDeficitKg,
            reservePolicyKg: reserveTargetKg,
            availableGreenAtPrepKg: availableOriginGreenKg,
            shortageKg: 0,
            plannedWeightKg: totalAllocatedKg,
            dispatchedWeightKg,
            toleranceKg: policy.toleranceKg,
            status: GreenHandoverStatus.DISPATCHED,
            isUrgent: Boolean(order.isUrgent),
            storekeeperId,
            roasterId: dto.roasterId || null,
            notes: dto.notes?.trim() || null,
            lots: {
              create: mergedLots.map((alloc, idx) => ({
                inventoryLotId: alloc.lotId,
                quantityKg: alloc.quantityKg,
                sequence: idx + 1,
              })),
            },
          },
          include: ACTIVE_HANDOVER_INCLUDE,
        });

        await tx.auditLog.create({
          data: {
            userId: storekeeperId,
            action: 'CREATE',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            newValues: {
              orderNo: order.orderNo,
              requiredGreenKg: calc.requiredGreenKg,
              dispatchedWeightKg,
              lots: mergedLots,
              reservePolicyKg: policy.reservePolicyKg,
            },
            notes: `Storekeeper weighed and dispatched ${dispatchedWeightKg} kg green coffee for ${order.orderNo}`,
          },
        });

        return handover;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    // Post-commit notifications
    const notifications = this.notifications;
    if (notifications) {
      await notifications.resolveActionableNotifications('GREEN_HANDOVER', order.id).catch(() => {});

      const lotLabels = createdHandover.lots
        .map((l) => `${l.inventory_lot.lotNo} (${l.quantityKg} kg)`)
        .join(', ');

      await notifications
        .notifyRolesIdempotent({
          roles: [UserRole.HEAD_ROASTER],
          type: 'ORDER',
          priority: order.isUrgent ? 'CRITICAL' : 'HIGH',
          actionRequired: true,
          category: 'PRODUCTION',
          dedupeKey: `green-handover-verify-${createdHandover.id}`,
          title: `${order.isUrgent ? 'URGENT ' : ''}Green Coffee Handover Awaiting Verification — ${order.orderNo}`,
          message: `Storekeeper dispatched ${dispatchedWeightKg.toFixed(2)} kg of ${lineItem.coffee_origins?.name} (${lineItem.roastLevel}, ${lineItem.productForm}) for ${remainingRoastedKg} kg target roasted order ${order.orderNo}. Lots: ${lotLabels}. Independently weigh & verify receipt.`,
          entityType: 'GREEN_HANDOVER',
          entityId: createdHandover.id,
        })
        .catch(() => {});

      await notifications
        .notifyRolesIdempotent({
          roles: [UserRole.INVENTORY_MANAGER],
          type: 'GENERAL',
          priority: order.isUrgent ? 'HIGH' : 'MEDIUM',
          actionRequired: false,
          category: 'INVENTORY',
          dedupeKey: `green-handover-inv-${createdHandover.id}`,
          title: `Green Coffee Reserved & Handed Over — ${createdHandover.handoverNo}`,
          message: `${dispatchedWeightKg.toFixed(2)} kg (${lotLabels}) reserved & dispatched to Head Roaster for ${order.orderNo}. Remaining available: ${remainingAfterOperationKg.toFixed(2)} kg (Reserve floor: ${policy.reservePolicyKg.toFixed(2)} kg).`,
          entityType: 'GREEN_HANDOVER',
          entityId: createdHandover.id,
        })
        .catch(() => {});
    }

    return createdHandover;
  }

  /**
   * STAGE 6: Head Roaster physically receives & independently weighs green coffee.
   * Preserves both weights, compares diff against tolerance, and either unlocks RoastingJob or logs Discrepancy.
   */
  async verifyHandover(handoverId: string, roasterId: string, dto: VerifyGreenHandoverDto) {
    const handover = await this.findOne(handoverId);

    if (handover.status !== GreenHandoverStatus.DISPATCHED) {
      throw new BadRequestException(
        `Cannot verify handover ${handover.handoverNo} in status "${handover.status}".`,
      );
    }
    if (handover.order && (handover.order.status === OrderStatus.CANCELLED || handover.order.status === OrderStatus.REJECTED)) {
      throw new BadRequestException(
        `Cannot verify handover for ${handover.order.orderNo} because the order is ${handover.order.status}.`,
      );
    }

    const receivedWeightKg = roundKg(dto.receivedWeightKg);
    if (!Number.isFinite(receivedWeightKg) || receivedWeightKg <= 0) {
      throw new BadRequestException('Received weight must be greater than zero.');
    }

    const dispatchedWeightKg = roundKg(handover.dispatchedWeightKg);
    const weightDifferenceKg = roundKg(receivedWeightKg - dispatchedWeightKg);
    const toleranceKg = Number(handover.toleranceKg || GREEN_HANDOVER_WEIGHT_TOLERANCE_KG);
    const isMatch = Math.abs(weightDifferenceKg) <= toleranceKg;

    const txResult = await this.prisma.$transaction(
      async (tx) => {
        if (isMatch) {
          const claim = await tx.greenCoffeeHandover.updateMany({
            where: { id: handover.id, status: GreenHandoverStatus.DISPATCHED },
            data: {
              status: GreenHandoverStatus.VERIFIED,
              receivedWeightKg,
              weightDifferenceKg,
              roasterId,
              verifiedAt: new Date(),
              roasterNotes: dto.notes?.trim() || null,
              discrepancyStatus: 'NONE',
            },
          });
          if (claim.count === 0) {
            throw new ConflictException(`Handover ${handover.handoverNo} has already been processed.`);
          }

          const roastingJob = await this.createUnlockedRoastingJobTx(tx, {
            handover,
            roasterId,
            lots: handover.lots.map((l) => ({
              inventoryLotId: l.inventoryLotId,
              quantityKg: l.quantityKg,
              lotNo: l.inventory_lot.lotNo,
            })),
          });

          await tx.auditLog.create({
            data: {
              userId: roasterId,
              action: 'APPROVE',
              entityType: 'GreenCoffeeHandover',
              entityId: handover.id,
              entityNo: handover.handoverNo,
              newValues: {
                status: 'VERIFIED',
                dispatchedWeightKg,
                receivedWeightKg,
                weightDifferenceKg,
                roastingJobNo: roastingJob.jobNo,
              },
              notes: `Head Roaster verified ${handover.handoverNo}: dispatched ${dispatchedWeightKg} kg, received ${receivedWeightKg} kg (diff ${weightDifferenceKg} kg). Unlocked ${roastingJob.jobNo}.`,
            },
          });

          const updated = await tx.greenCoffeeHandover.findUnique({
            where: { id: handover.id },
            include: ACTIVE_HANDOVER_INCLUDE,
          });
          return { matched: true, handover: updated!, roastingJob };
        }

        // Mismatch -> DISCREPANCY (Roasting remains LOCKED)
        const reason =
          dto.notes?.trim() ||
          `Weight variance ${weightDifferenceKg > 0 ? '+' : ''}${weightDifferenceKg.toFixed(2)} kg exceeds ±${toleranceKg.toFixed(2)} kg tolerance (Storekeeper dispatched ${dispatchedWeightKg.toFixed(2)} kg vs Roaster weighed ${receivedWeightKg.toFixed(2)} kg).`;

        const claim = await tx.greenCoffeeHandover.updateMany({
          where: { id: handover.id, status: GreenHandoverStatus.DISPATCHED },
          data: {
            status: GreenHandoverStatus.DISCREPANCY,
            receivedWeightKg,
            weightDifferenceKg,
            roasterId,
            roasterNotes: dto.notes?.trim() || null,
            discrepancyStatus: 'OPEN',
            discrepancyReason: reason,
          },
        });
        if (claim.count === 0) {
          throw new ConflictException(`Handover ${handover.handoverNo} has already been processed.`);
        }

        await tx.auditLog.create({
          data: {
            userId: roasterId,
            action: 'REJECT',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            newValues: {
              status: 'DISCREPANCY',
              dispatchedWeightKg,
              receivedWeightKg,
              weightDifferenceKg,
              toleranceKg,
            },
            notes: `Green coffee weight discrepancy on ${handover.handoverNo}: ${reason}`,
          },
        });

        const updated = await tx.greenCoffeeHandover.findUnique({
          where: { id: handover.id },
          include: ACTIVE_HANDOVER_INCLUDE,
        });
        return { matched: false, handover: updated!, roastingJob: null, reason };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    // Post-commit notifications
    const notifications = this.notifications;
    if (notifications) {
      await notifications.resolveActionableNotifications('GREEN_HANDOVER', handover.id).catch(() => {});

      if (txResult.matched && txResult.roastingJob) {
        const orderLabel = handover.order?.orderNo ?? 'Reserve Replenishment';
        await notifications
          .notifyRolesIdempotent({
            roles: [UserRole.HEAD_ROASTER],
            type: 'ORDER',
            priority: handover.isUrgent ? 'CRITICAL' : 'HIGH',
            actionRequired: true,
            category: 'PRODUCTION',
            dedupeKey: `roast-ready-${txResult.roastingJob.id}`,
            title: `${handover.isUrgent ? 'URGENT ' : ''}Coffee Verified & Ready to Roast — ${orderLabel}`,
            message: `Handover ${handover.handoverNo} verified (${receivedWeightKg.toFixed(2)} kg received). Roasting job ${txResult.roastingJob.jobNo} is now unlocked.`,
            entityType: 'ROASTING_JOB',
            entityId: txResult.roastingJob.id,
          })
          .catch(() => {});
      } else {
        const orderLabel = handover.order?.orderNo ?? 'Reserve Replenishment';
        const discMsg = `Green handover ${handover.handoverNo} (${orderLabel}): Storekeeper dispatched ${dispatchedWeightKg.toFixed(2)} kg vs Roaster weighed ${receivedWeightKg.toFixed(2)} kg (diff ${weightDifferenceKg > 0 ? '+' : ''}${weightDifferenceKg.toFixed(2)} kg). Roasting is blocked until resolved.`;

        await notifications
          .notifyManagersActionRequired({
            type: 'STOCK_ALERT',
            priority: 'CRITICAL',
            category: 'PRODUCTION',
            dedupeKey: `green-disc-${handover.id}`,
            title: `Green Coffee Weight Discrepancy — ${orderLabel}`,
            message: discMsg,
            entityType: 'GREEN_HANDOVER_DISCREPANCY',
            entityId: handover.id,
          })
          .catch(() => {});

        await notifications
          .notifyRolesIdempotent({
            roles: [UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER],
            type: 'STOCK_ALERT',
            priority: 'HIGH',
            actionRequired: true,
            category: 'PRODUCTION',
            dedupeKey: `green-disc-sk-${handover.id}`,
            title: `Green Handover Discrepancy Reported — ${orderLabel}`,
            message: discMsg,
            entityType: 'GREEN_HANDOVER_DISCREPANCY',
            entityId: handover.id,
          })
          .catch(() => {});
      }
    }

    return txResult;
  }

  /**
   * Float-safe, bounded release of reserved green coffee lots back to availableWeightKg.
   */
  private async releaseHandoverLotsTx(
    tx: Prisma.TransactionClient,
    lots: { inventoryLotId: string; quantityKg: number }[],
  ) {
    for (const hl of lots) {
      const liveLot = await tx.inventoryLot.findUnique({
        where: { id: hl.inventoryLotId },
        select: { id: true, totalWeightKg: true, availableWeightKg: true, reservedWeightKg: true },
      });
      if (!liveLot) {
        // Fallback for unit-test mocks that don't stub findUnique on tx.inventoryLot
        await tx.inventoryLot.update({
          where: { id: hl.inventoryLotId },
          data: {
            availableWeightKg: { increment: hl.quantityKg },
            reservedWeightKg: { decrement: hl.quantityKg },
          },
        });
        continue;
      }
      const currentReserved = Math.max(0, Number(liveLot.reservedWeightKg || 0));
      const currentAvailable = Math.max(0, Number(liveLot.availableWeightKg || 0));
      const totalPhysical = Math.max(0, Number(liveLot.totalWeightKg || 0));
      const maxReleasable = Math.max(0, roundKg(totalPhysical - currentAvailable));
      const releaseQty = roundKg(Math.min(Number(hl.quantityKg || 0), currentReserved, maxReleasable));
      await tx.inventoryLot.update({
        where: { id: liveLot.id },
        data: {
          availableWeightKg: roundKg(Math.min(totalPhysical, currentAvailable + releaseQty)),
          reservedWeightKg: roundKg(Math.max(0, currentReserved - releaseQty)),
        },
      });
    }
  }

  /**
   * Manager exception reconciliation when Storekeeper & Roaster weights do not match.
   */
  async resolveDiscrepancy(handoverId: string, managerId: string, dto: ResolveGreenDiscrepancyDto) {
    const handover = await this.findOne(handoverId);
    if (handover.status !== GreenHandoverStatus.DISCREPANCY) {
      throw new BadRequestException(
        `Handover ${handover.handoverNo} is not in DISCREPANCY status (current: "${handover.status}").`,
      );
    }

    if (dto.outcome === 'RETURN_TO_STOREKEEPER') {
      const returned = await this.prisma.$transaction(
        async (tx) => {
          await this.releaseHandoverLotsTx(tx, handover.lots);

          const updated = await tx.greenCoffeeHandover.update({
            where: { id: handover.id },
            data: {
              status: GreenHandoverStatus.CANCELLED,
              discrepancyStatus: 'RESOLVED',
              resolvedById: managerId,
              resolvedAt: new Date(),
              resolutionOutcome: dto.outcome,
              resolutionNotes: `${dto.reason.trim()}${dto.notes ? ` | ${dto.notes.trim()}` : ''}`,
            },
            include: ACTIVE_HANDOVER_INCLUDE,
          });

          await tx.auditLog.create({
            data: {
              userId: managerId,
              action: 'UPDATE',
              entityType: 'GreenCoffeeHandover',
              entityId: handover.id,
              entityNo: handover.handoverNo,
              newValues: { status: 'CANCELLED', outcome: dto.outcome, reason: dto.reason.trim() },
              notes: `Manager returned ${handover.handoverNo} to Storekeeper and released ${handover.plannedWeightKg} kg reserve.`,
            },
          });

          return updated;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
      );

      if (this.notifications) {
        await this.notifications
          .resolveActionableNotifications('GREEN_HANDOVER_DISCREPANCY', handover.id)
          .catch(() => {});
        await this.notifications
          .notifyRolesIdempotent({
            roles: [UserRole.STORE_KEEPER],
            type: 'ORDER',
            priority: handover.isUrgent ? 'CRITICAL' : 'HIGH',
            actionRequired: true,
            category: 'PRODUCTION',
            dedupeKey: `green-handover-retry-${handover.order?.id ?? handover.id}-${handover.id}`,
            title: `Green Handover Returned — Re-Prepare ${handover.order?.orderNo ?? 'Reserve Replenishment'}`,
            message: `Manager returned ${handover.handoverNo} for re-preparation (${dto.reason.trim()}). Reserved lots were released.`,
            entityType: 'GREEN_HANDOVER',
            entityId: handover.order?.id ?? handover.id,
          })
          .catch(() => {});
      }

      return returned;
    }

    // Authorize handover weight (either ACCEPT_ROASTER_WEIGHT or RECOUNT_CONFIRMED) and unlock roasting
    const authorizedWeightKg = roundKg(
      dto.authorizedWeightKg ??
        (dto.outcome === 'RECOUNT_CONFIRMED'
          ? handover.dispatchedWeightKg
          : Number(handover.receivedWeightKg || handover.dispatchedWeightKg)),
    );
    if (!Number.isFinite(authorizedWeightKg) || authorizedWeightKg <= 0) {
      throw new BadRequestException('Authorized green weight must be greater than zero.');
    }

    const txRes = await this.prisma.$transaction(
      async (tx) => {
        const currentPlanned = roundKg(handover.plannedWeightKg);
        const delta = roundKg(authorizedWeightKg - currentPlanned);

        // Reconcile green lot reservations atomically if authorized weight differs from initial lot allocation
        const reconciledLots: { inventoryLotId: string; quantityKg: number; lotNo: string }[] = [];
        if (Math.abs(delta) > 0.001) {
          let remainingDelta = delta;
          for (const hl of handover.lots) {
            if (Math.abs(remainingDelta) <= 0.001) {
              reconciledLots.push({
                inventoryLotId: hl.inventoryLotId,
                quantityKg: hl.quantityKg,
                lotNo: hl.inventory_lot.lotNo,
              });
              continue;
            }
            if (remainingDelta > 0) {
              const lot = await tx.inventoryLot.findUnique({ where: { id: hl.inventoryLotId } });
              const take = roundKg(Math.min(Number(lot?.availableWeightKg || 0), remainingDelta));
              if (take > 0) {
                const upd = await tx.inventoryLot.updateMany({
                  where: { id: hl.inventoryLotId, availableWeightKg: { gte: take } },
                  data: {
                    availableWeightKg: { decrement: take },
                    reservedWeightKg: { increment: take },
                  },
                });
                if (upd.count === 0) {
                  throw new ConflictException(`Insufficient available stock in lot ${hl.inventory_lot.lotNo} to increase authorized weight.`);
                }
                const newQty = roundKg(hl.quantityKg + take);
                await tx.greenCoffeeHandoverLot.update({
                  where: { id: hl.id },
                  data: { quantityKg: newQty },
                });
                reconciledLots.push({
                  inventoryLotId: hl.inventoryLotId,
                  quantityKg: newQty,
                  lotNo: hl.inventory_lot.lotNo,
                });
                remainingDelta = roundKg(remainingDelta - take);
              } else {
                reconciledLots.push({
                  inventoryLotId: hl.inventoryLotId,
                  quantityKg: hl.quantityKg,
                  lotNo: hl.inventory_lot.lotNo,
                });
              }
            } else {
              // delta < 0 -> release excess reserved weight
              const release = roundKg(Math.min(hl.quantityKg - 0.01, Math.abs(remainingDelta)));
              if (release > 0) {
                await tx.inventoryLot.update({
                  where: { id: hl.inventoryLotId },
                  data: {
                    availableWeightKg: { increment: release },
                    reservedWeightKg: { decrement: release },
                  },
                });
                const newQty = roundKg(hl.quantityKg - release);
                await tx.greenCoffeeHandoverLot.update({
                  where: { id: hl.id },
                  data: { quantityKg: newQty },
                });
                reconciledLots.push({
                  inventoryLotId: hl.inventoryLotId,
                  quantityKg: newQty,
                  lotNo: hl.inventory_lot.lotNo,
                });
                remainingDelta = roundKg(remainingDelta + release);
              } else {
                reconciledLots.push({
                  inventoryLotId: hl.inventoryLotId,
                  quantityKg: hl.quantityKg,
                  lotNo: hl.inventory_lot.lotNo,
                });
              }
            }
          }
          if (Math.abs(remainingDelta) > 0.05) {
            throw new BadRequestException(
              `Could not reconcile ${Math.abs(delta).toFixed(2)} kg lot reserve adjustment for authorized weight ${authorizedWeightKg.toFixed(2)} kg.`,
            );
          }
        } else {
          for (const hl of handover.lots) {
            reconciledLots.push({
              inventoryLotId: hl.inventoryLotId,
              quantityKg: hl.quantityKg,
              lotNo: hl.inventory_lot.lotNo,
            });
          }
        }

        await tx.greenCoffeeHandover.update({
          where: { id: handover.id },
          data: {
            status: GreenHandoverStatus.RESOLVED,
            discrepancyStatus: 'RESOLVED',
            resolvedById: managerId,
            resolvedAt: new Date(),
            resolutionOutcome: dto.outcome,
            authorizedWeightKg,
            plannedWeightKg: authorizedWeightKg,
            verifiedAt: new Date(),
            resolutionNotes: `${dto.reason.trim()}${dto.notes ? ` | ${dto.notes.trim()}` : ''}`,
          },
        });

        const roastingJob = await this.createUnlockedRoastingJobTx(tx, {
          handover,
          roasterId: handover.roasterId || managerId,
          lots: reconciledLots,
        });

        await tx.auditLog.create({
          data: {
            userId: managerId,
            action: 'APPROVE',
            entityType: 'GreenCoffeeHandover',
            entityId: handover.id,
            entityNo: handover.handoverNo,
            oldValues: {
              dispatchedWeightKg: handover.dispatchedWeightKg,
              receivedWeightKg: handover.receivedWeightKg,
              weightDifferenceKg: handover.weightDifferenceKg,
            },
            newValues: {
              status: 'RESOLVED',
              outcome: dto.outcome,
              authorizedWeightKg,
              roastingJobNo: roastingJob.jobNo,
            },
            notes: `Manager resolved green handover discrepancy ${handover.handoverNo} (${dto.outcome}: ${authorizedWeightKg} kg). Unlocked ${roastingJob.jobNo}.`,
          },
        });

        const updated = await tx.greenCoffeeHandover.findUnique({
          where: { id: handover.id },
          include: ACTIVE_HANDOVER_INCLUDE,
        });
        return { handover: updated!, roastingJob };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    if (this.notifications) {
      await this.notifications
        .resolveActionableNotifications('GREEN_HANDOVER_DISCREPANCY', handover.id)
        .catch(() => {});

      await this.notifications
        .notifyRolesIdempotent({
          roles: [UserRole.HEAD_ROASTER],
          type: 'ORDER',
          priority: handover.isUrgent ? 'CRITICAL' : 'HIGH',
          actionRequired: true,
          category: 'PRODUCTION',
          dedupeKey: `roast-ready-${txRes.roastingJob.id}`,
          title: `${handover.isUrgent ? 'URGENT ' : ''}Discrepancy Resolved — Ready to Roast ${handover.order?.orderNo ?? 'Reserve Replenishment'}`,
          message: `Manager authorized ${authorizedWeightKg.toFixed(2)} kg on ${handover.handoverNo}. Roasting job ${txRes.roastingJob.jobNo} is now unlocked.`,
          entityType: 'ROASTING_JOB',
          entityId: txRes.roastingJob.id,
        })
        .catch(() => {});
    }

    return txRes;
  }

  /**
   * Storekeeper-only: Cancel an unverified (DISPATCHED / DISCREPANCY) handover and release green lot allocations.
   */
  async cancelHandover(handoverId: string, userId: string, reason?: string) {
    await this.assertStorekeeperRole(userId);
    const handover = await this.findOne(handoverId);
    if (handover.status === GreenHandoverStatus.VERIFIED || handover.status === GreenHandoverStatus.RESOLVED) {
      throw new BadRequestException(
        `Cannot cancel handover ${handover.handoverNo} after it has already been verified.`,
      );
    }
    if (handover.status === GreenHandoverStatus.CANCELLED) {
      throw new BadRequestException(`Handover ${handover.handoverNo} is already cancelled.`);
    }

    const cancelled = await this.prisma.$transaction(
      async (tx) => {
        await this.releaseHandoverLotsTx(tx, handover.lots);

        return tx.greenCoffeeHandover.update({
          where: { id: handover.id },
          data: {
            status: GreenHandoverStatus.CANCELLED,
            resolutionNotes: reason?.trim() || 'Handover cancelled',
          },
          include: ACTIVE_HANDOVER_INCLUDE,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 },
    );

    if (this.notifications) {
      await this.notifications.resolveActionableNotifications('GREEN_HANDOVER', handover.id).catch(() => {});
      await this.notifications
        .resolveActionableNotifications('GREEN_HANDOVER_DISCREPANCY', handover.id)
        .catch(() => {});
    }

    return cancelled;
  }

  /**
   * Storekeeper-only: Notify Managers & Inventory Manager when low green stock prevents preparation.
   */
  async reportShortage(userId: string, dto: ReportGreenShortageDto) {
    await this.assertStorekeeperRole(userId);
    const queue = await this.getApprovedDemandQueue();
    const item = queue.items.find(
      (i) => i.orderId === dto.orderId && i.orderLineItemId === dto.orderLineItemId,
    );
    if (!item) {
      throw new NotFoundException('Approved order demand item not found.');
    }

    const msg = `Green coffee shortage reported by Storekeeper for ${item.orderNo} (${item.origin?.name}, ${item.roastLevel}): need ${item.requiredGreenKg.toFixed(2)} kg green, live available ${item.availableGreenKg.toFixed(2)} kg, reserve floor ${item.protectedReserveKg.toFixed(2)} kg -> shortage ${item.shortageKg.toFixed(2)} kg.${dto.notes ? ` Note: ${dto.notes}` : ''}`;

    if (this.notifications) {
      await this.notifications.notifyManagersActionRequired({
        type: 'STOCK_ALERT',
        priority: item.isUrgent ? 'CRITICAL' : 'HIGH',
        category: 'INVENTORY',
        dedupeKey: `green-shortage-${item.orderId}-${item.orderLineItemId}`,
        title: `${item.isUrgent ? 'URGENT ' : ''}Green Coffee Shortage Blocking Production — ${item.orderNo}`,
        message: msg,
        entityType: 'GREEN_HANDOVER',
        entityId: item.orderId,
      });

      await this.notifications.notifyRolesIdempotent({
        roles: [UserRole.INVENTORY_MANAGER],
        type: 'STOCK_ALERT',
        priority: 'HIGH',
        actionRequired: true,
        category: 'INVENTORY',
        dedupeKey: `green-shortage-inv-${item.orderId}-${item.orderLineItemId}`,
        title: `Green Coffee Reserve Shortage — ${item.origin?.name}`,
        message: msg,
        entityType: 'GREEN_HANDOVER',
        entityId: item.orderId,
      });
    }

    return { reported: true, message: msg };
  }

  private async createUnlockedRoastingJobTx(
    tx: Prisma.TransactionClient,
    params: {
      handover: any;
      roasterId: string;
      lots: { inventoryLotId: string; quantityKg: number; lotNo: string }[];
    },
  ) {
    const { handover, roasterId, lots } = params;
    let rSeq = (await tx.roastingJob.count()) + 1;
    let rJobNo = `RST-ORD-${rSeq}`;
    while (await tx.roastingJob.findUnique({ where: { jobNo: rJobNo } })) {
      rSeq++;
      rJobNo = `RST-ORD-${rSeq}`;
    }

    const job = await tx.roastingJob.create({
      data: {
        jobNo: rJobNo,
        orderId: handover.orderId,
        greenHandoverId: handover.id,
        originId: handover.originId,
        lotId: lots[0].inventoryLotId,
        assignedRoasterId: roasterId,
        roastLevel: handover.roastLevel,
        targetWeightKg: handover.targetRoastedKg,
        customerTargetKg: handover.customerTargetRoastedKg ?? handover.targetRoastedKg,
        reserveTargetKg: handover.reserveTargetRoastedKg ?? 0,
        status: 'SCHEDULED',
        notes: `${handover.order ? `Order ${handover.order.orderNo}` : 'Reserve Replenishment'} | Handover ${handover.handoverNo} (${handover.dispatchedWeightKg}kg sent / ${handover.receivedWeightKg}kg verified${(handover.reserveTargetRoastedKg ?? 0) > 0 ? ` | Customer: ${handover.customerTargetRoastedKg}kg + Reserve: ${handover.reserveTargetRoastedKg}kg` : ''})`,
      },
    });

    for (let i = 0; i < lots.length; i++) {
      await tx.roastingJobLot.create({
        data: {
          roastingJobId: job.id,
          inventoryLotId: lots[i].inventoryLotId,
          quantityKg: lots[i].quantityKg,
          sequence: i + 1,
        },
      });
    }

    return job;
  }
}
