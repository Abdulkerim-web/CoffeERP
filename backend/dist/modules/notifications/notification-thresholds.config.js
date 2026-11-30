"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NOTIFICATION_THRESHOLDS = void 0;
function envNumber(key, fallback) {
    const raw = process.env[key];
    if (!raw)
        return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
exports.NOTIFICATION_THRESHOLDS = {
    LOW_STOCK_KG: envNumber('NOTIF_LOW_STOCK_KG', 50),
    SIGNIFICANT_STOCK_LOSS_KG: envNumber('NOTIF_SIGNIFICANT_STOCK_LOSS_KG', 25),
    LOW_BANK_BALANCE_ETB: envNumber('NOTIF_LOW_BANK_BALANCE_ETB', 50000),
    SIGNIFICANT_BANK_TX_ETB: envNumber('NOTIF_SIGNIFICANT_BANK_TX_ETB', 100000),
    SIGNIFICANT_CUSTOMER_PAYMENT_ETB: envNumber('NOTIF_SIGNIFICANT_CUSTOMER_PAYMENT_ETB', 25000),
    HIGH_VALUE_ORDER_ETB: envNumber('NOTIF_HIGH_VALUE_ORDER_ETB', 50000),
    SIGNIFICANT_PACKAGING_LOSS_PCT: envNumber('NOTIF_SIGNIFICANT_PACKAGING_LOSS_PCT', 5),
    APPROVAL_REMINDER_HOURS: envNumber('NOTIF_APPROVAL_REMINDER_HOURS', 24),
    APPROVAL_ESCALATION_HOURS: envNumber('NOTIF_APPROVAL_ESCALATION_HOURS', 48),
    STALLED_RECEIVING_HOURS: envNumber('NOTIF_STALLED_RECEIVING_HOURS', 48),
    STALLED_ROASTING_HOURS: envNumber('NOTIF_STALLED_ROASTING_HOURS', 24),
    OVERDUE_DELIVERY_HOURS: envNumber('NOTIF_OVERDUE_DELIVERY_HOURS', 24),
};
//# sourceMappingURL=notification-thresholds.config.js.map