"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PREFERRED_RESERVE_ORIGIN_NAMES = exports.PREFERRED_RESERVE_ORIGIN_CODES = exports.DEFAULT_ROAST_YIELD_PCT = exports.GREEN_HANDOVER_WEIGHT_TOLERANCE_KG = exports.GREEN_RESERVE_POLICY_KG = exports.FINISHED_RESERVE_TARGET_KG = void 0;
exports.roundKg = roundKg;
exports.isPreferredReserveOrigin = isPreferredReserveOrigin;
exports.calculateProductionAndReservePlan = calculateProductionAndReservePlan;
exports.calculateGreenRequirement = calculateGreenRequirement;
exports.FINISHED_RESERVE_TARGET_KG = 20;
exports.GREEN_RESERVE_POLICY_KG = exports.FINISHED_RESERVE_TARGET_KG;
exports.GREEN_HANDOVER_WEIGHT_TOLERANCE_KG = 0.05;
exports.DEFAULT_ROAST_YIELD_PCT = 85;
exports.PREFERRED_RESERVE_ORIGIN_CODES = new Set([
    'JIM',
    'GUJ',
    'BEN',
    'HAR',
    'YIR',
]);
exports.PREFERRED_RESERVE_ORIGIN_NAMES = new Set([
    'jimma',
    'guji',
    'guji natural',
    'bench maji',
    'harar',
    'harrar',
    'yirgacheffe',
]);
function roundKg(value) {
    return Number(Number(value || 0).toFixed(2));
}
function isPreferredReserveOrigin(origin) {
    if (!origin)
        return false;
    if (origin.isPreferredReserve === true)
        return true;
    const code = (origin.code || '').trim().toUpperCase();
    const name = (origin.name || '').trim().toLowerCase();
    if (code.includes('TEST') || name.includes('test'))
        return false;
    return (exports.PREFERRED_RESERVE_ORIGIN_CODES.has(code) ||
        exports.PREFERRED_RESERVE_ORIGIN_NAMES.has(name));
}
function calculateProductionAndReservePlan(params) {
    const customerOrderedKg = Math.max(0, roundKg(params.customerOrderedKg));
    const customerFulfilledFromStockKg = Math.max(0, roundKg(params.customerFulfilledFromStockKg ?? 0));
    const alreadyProducedCustomerKg = Math.max(0, roundKg(params.alreadyProducedCustomerKg ?? 0));
    const customerProductionKg = Math.max(0, roundKg(customerOrderedKg - customerFulfilledFromStockKg - alreadyProducedCustomerKg));
    const isPreferredOrigin = Boolean(params.isPreferredOrigin);
    const reserveTargetKg = isPreferredOrigin
        ? Math.max(0, roundKg(params.reserveTargetKg ?? exports.FINISHED_RESERVE_TARGET_KG))
        : 0;
    const existingEligibleReserveKg = Math.max(0, roundKg(params.existingEligibleReserveKg));
    const reserveConsumedByOrderKg = Math.max(0, roundKg(params.reserveConsumedByOrderKg ?? 0));
    const reserveDeficitKg = isPreferredOrigin
        ? Math.max(0, roundKg(reserveTargetKg - existingEligibleReserveKg))
        : 0;
    const reserveReplenishmentTargetKg = reserveDeficitKg;
    const targetRoastedKg = roundKg(customerProductionKg + reserveReplenishmentTargetKg);
    const expectedYieldPct = params.expectedYieldPct && params.expectedYieldPct > 0
        ? Number(params.expectedYieldPct)
        : exports.DEFAULT_ROAST_YIELD_PCT;
    const yieldDecimal = expectedYieldPct / 100;
    const expectedLossPct = roundKg(100 - expectedYieldPct);
    const customerGreenKg = customerProductionKg > 0 ? roundKg(customerProductionKg / yieldDecimal) : 0;
    const reserveGreenKg = reserveReplenishmentTargetKg > 0
        ? roundKg(reserveReplenishmentTargetKg / yieldDecimal)
        : 0;
    const requiredGreenKg = targetRoastedKg > 0 ? roundKg(targetRoastedKg / yieldDecimal) : 0;
    const expectedCustomerLossKg = Math.max(0, roundKg(customerGreenKg - customerProductionKg));
    const expectedReserveLossKg = Math.max(0, roundKg(reserveGreenKg - reserveReplenishmentTargetKg));
    const expectedTotalLossKg = Math.max(0, roundKg(requiredGreenKg - targetRoastedKg));
    const availableGreenKg = Math.max(0, roundKg(params.availableGreenKg));
    const requiredGreenToPrepareKg = roundKg(Math.min(requiredGreenKg, availableGreenKg));
    const shortageKg = Math.max(0, roundKg(requiredGreenKg - availableGreenKg));
    const remainingGreenAfterKg = Math.max(0, roundKg(availableGreenKg - requiredGreenToPrepareKg));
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
function calculateGreenRequirement(params) {
    return calculateProductionAndReservePlan({
        customerOrderedKg: params.targetRoastedKg,
        customerFulfilledFromStockKg: 0,
        isPreferredOrigin: false,
        existingEligibleReserveKg: 0,
        expectedYieldPct: params.expectedYieldPct,
        availableGreenKg: params.availableGreenKg,
    });
}
//# sourceMappingURL=green-handover.constants.js.map