export declare const FINISHED_RESERVE_TARGET_KG = 20;
export declare const GREEN_RESERVE_POLICY_KG = 20;
export declare const GREEN_HANDOVER_WEIGHT_TOLERANCE_KG = 0.05;
export declare const DEFAULT_ROAST_YIELD_PCT = 85;
export declare const PREFERRED_RESERVE_ORIGIN_CODES: Set<string>;
export declare const PREFERRED_RESERVE_ORIGIN_NAMES: Set<string>;
export declare function roundKg(value: number): number;
export declare function isPreferredReserveOrigin(origin?: {
    isPreferredReserve?: boolean | null;
    code?: string | null;
    name?: string | null;
} | null): boolean;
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
export declare function calculateProductionAndReservePlan(params: ProductionReservePlanInput): ProductionReservePlanResult;
export declare function calculateGreenRequirement(params: {
    targetRoastedKg: number;
    expectedYieldPct?: number;
    availableGreenKg: number;
}): ProductionReservePlanResult;
