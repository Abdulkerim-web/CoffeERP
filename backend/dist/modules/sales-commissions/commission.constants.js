"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SALES_COMMISSION_SETTING_KEY = exports.SALES_COMMISSION_RATE_DECIMAL = exports.SALES_COMMISSION_RATE_BPS = exports.SALES_COMMISSION_RATE_PERCENT = void 0;
exports.roundCurrency = roundCurrency;
exports.calculateCommissionAmount = calculateCommissionAmount;
exports.SALES_COMMISSION_RATE_PERCENT = 4;
exports.SALES_COMMISSION_RATE_BPS = 400;
exports.SALES_COMMISSION_RATE_DECIMAL = 0.04;
exports.SALES_COMMISSION_SETTING_KEY = 'sales_commission_rate_bps';
function roundCurrency(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
function calculateCommissionAmount(paymentAmount, rateBps = exports.SALES_COMMISSION_RATE_BPS) {
    const paymentCents = Math.round(paymentAmount * 100);
    const commissionCents = Math.round((paymentCents * rateBps) / 10000);
    return commissionCents / 100;
}
//# sourceMappingURL=commission.constants.js.map