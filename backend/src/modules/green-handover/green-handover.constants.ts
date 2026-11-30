/**
 * Centralized operational constants & authoritative calculations for
 * Demand-Driven Production, Fresh Roasted Reserve (20 kg per 5 Preferred Origins),
 * Roasting Yield/Loss, and Green Coffee Preparation & Handover.
 */
export const FINISHED_RESERVE_TARGET_KG = 20;
export const GREEN_RESERVE_POLICY_KG = FINISHED_RESERVE_TARGET_KG; // backwards-compatible alias
export const GREEN_HANDOVER_WEIGHT_TOLERANCE_KG = 0.05;
export const DEFAULT_ROAST_YIELD_PCT = 85;

export const PREFERRED_RESERVE_ORIGIN_CODES = new Set([
  'JIM',
  'GUJ',
  'BEN',
  'HAR',
  'YIR',
]);

export const PREFERRED_RESERVE_ORIGIN_NAMES = new Set([
  'jimma',
  'guji',
  'guji natural',
  'bench maji',
  'harar',
  'harrar',
  'yirgacheffe',
]);

export function roundKg(value: number): number {
  return Number(Number(value || 0).toFixed(2));
}

export function isPreferredReserveOrigin(origin?: {
  isPreferredReserve?: boolean | null;
  code?: string | null;
  name?: string | null;
} | null): boolean {
  if (!origin) return false;
  if (origin.isPreferredReserve === true) return true;
  const code = (origin.code || '').trim().toUpperCase();
  const name = (origin.name || '').trim().toLowerCase();
  if (code.includes('TEST') || name.includes('test')) return false;
  return (
    PREFERRED_RESERVE_ORIGIN_CODES.has(code) ||
    PREFERRED_RESERVE_ORIGIN_NAMES.has(name)
  );
}

export interface ProductionReservePlanInput {
  customerOrderedKg: number;
  customerFulfilledFromStockKg?: number;
  alreadyProducedCustomerKg?: number;
  isPreferredOrigin: boolean;
  reserveTargetKg?: number;
  existingEligibleReserveKg: number;
  reserveConsumedByOrderKg?: number;
  expectedYieldPct?: number;
  availableGreenKg: number;
}

export interface ProductionReservePlanResult {
  customerOrderedKg: number;
  customerFulfilledFromStockKg: number;
  customerProductionKg: number;
  isPreferredOrigin: boolean;
  reserveTargetKg: number;
  existingEligibleReserveKg: number;
  reserveConsumedByOrderKg: number;
  reserveDeficitKg: number;
  reserveReplenishmentTargetKg: number;
  targetRoastedKg: number;
  expectedYieldPct: number;
  expectedLossPct: number;
  customerGreenKg: number;
  reserveGreenKg: number;
  requiredGreenKg: number;
  expectedCustomerLossKg: number;
  expectedReserveLossKg: number;
  expectedTotalLossKg: number;
  availableGreenKg: number;
  requiredGreenToPrepareKg: number;
  shortageKg: number;
  remainingGreenAfterKg: number;
  isOperationPermitted: boolean;
}

/**
 * Authoritative formula:
 *   C = max(0, customerOrderedKg - customerFulfilledFromStockKg - alreadyProducedCustomerKg)
 *   D = isPreferredOrigin ? max(0, R - S) : 0
 *   Y = expectedYieldPct / 100
 *   G_C = C / Y
 *   G_R = D / Y
 *   G_T = (C + D) / Y
 */
export function calculateProductionAndReservePlan(
  params: ProductionReservePlanInput,
): ProductionReservePlanResult {
  const customerOrderedKg = Math.max(0, roundKg(params.customerOrderedKg));
  const customerFulfilledFromStockKg = Math.max(
    0,
    roundKg(params.customerFulfilledFromStockKg ?? 0),
  );
  const alreadyProducedCustomerKg = Math.max(
    0,
    roundKg(params.alreadyProducedCustomerKg ?? 0),
  );
  const customerProductionKg = Math.max(
    0,
    roundKg(
      customerOrderedKg - customerFulfilledFromStockKg - alreadyProducedCustomerKg,
    ),
  );

  const isPreferredOrigin = Boolean(params.isPreferredOrigin);
  const reserveTargetKg = isPreferredOrigin
    ? Math.max(0, roundKg(params.reserveTargetKg ?? FINISHED_RESERVE_TARGET_KG))
    : 0;
  const existingEligibleReserveKg = Math.max(
    0,
    roundKg(params.existingEligibleReserveKg),
  );
  const reserveConsumedByOrderKg = Math.max(
    0,
    roundKg(params.reserveConsumedByOrderKg ?? 0),
  );
  const reserveDeficitKg = isPreferredOrigin
    ? Math.max(0, roundKg(reserveTargetKg - existingEligibleReserveKg))
    : 0;
  const reserveReplenishmentTargetKg = reserveDeficitKg;

  const targetRoastedKg = roundKg(customerProductionKg + reserveReplenishmentTargetKg);

  const expectedYieldPct =
    params.expectedYieldPct && params.expectedYieldPct > 0
      ? Number(params.expectedYieldPct)
      : DEFAULT_ROAST_YIELD_PCT;
  const yieldDecimal = expectedYieldPct / 100;
  const expectedLossPct = roundKg(100 - expectedYieldPct);

  const customerGreenKg =
    customerProductionKg > 0 ? roundKg(customerProductionKg / yieldDecimal) : 0;
  const reserveGreenKg =
    reserveReplenishmentTargetKg > 0
      ? roundKg(reserveReplenishmentTargetKg / yieldDecimal)
      : 0;
  const requiredGreenKg =
    targetRoastedKg > 0 ? roundKg(targetRoastedKg / yieldDecimal) : 0;

  const expectedCustomerLossKg = Math.max(
    0,
    roundKg(customerGreenKg - customerProductionKg),
  );
  const expectedReserveLossKg = Math.max(
    0,
    roundKg(reserveGreenKg - reserveReplenishmentTargetKg),
  );
  const expectedTotalLossKg = Math.max(
    0,
    roundKg(requiredGreenKg - targetRoastedKg),
  );

  const availableGreenKg = Math.max(0, roundKg(params.availableGreenKg));
  const requiredGreenToPrepareKg = roundKg(
    Math.min(requiredGreenKg, availableGreenKg),
  );
  const shortageKg = Math.max(0, roundKg(requiredGreenKg - availableGreenKg));
  const remainingGreenAfterKg = Math.max(
    0,
    roundKg(availableGreenKg - requiredGreenToPrepareKg),
  );
  const isOperationPermitted = requiredGreenKg > 0 && shortageKg <= 0.01;

  return {
    customerOrderedKg,
    customerFulfilledFromStockKg,
    customerProductionKg,
    isPreferredOrigin,
    reserveTargetKg,
    existingEligibleReserveKg,
    reserveConsumedByOrderKg,
    reserveDeficitKg,
    reserveReplenishmentTargetKg,
    targetRoastedKg,
    expectedYieldPct,
    expectedLossPct,
    customerGreenKg,
    reserveGreenKg,
    requiredGreenKg,
    expectedCustomerLossKg,
    expectedReserveLossKg,
    expectedTotalLossKg,
    availableGreenKg,
    requiredGreenToPrepareKg,
    shortageKg,
    remainingGreenAfterKg,
    isOperationPermitted,
  };
}

/**
 * Legacy-compatible helper for simple single-target yield conversion.
 */
export function calculateGreenRequirement(params: {
  targetRoastedKg: number;
  expectedYieldPct?: number;
  availableGreenKg: number;
}) {
  return calculateProductionAndReservePlan({
    customerOrderedKg: params.targetRoastedKg,
    customerFulfilledFromStockKg: 0,
    isPreferredOrigin: false,
    existingEligibleReserveKg: 0,
    expectedYieldPct: params.expectedYieldPct,
    availableGreenKg: params.availableGreenKg,
  });
}
