/**
 * Centralized thresholds and escalation windows for Flavor ERP notifications.
 * Can be overridden via environment variables without modifying service code.
 */
function envNumber(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const NOTIFICATION_THRESHOLDS = {
  // Inventory & Stock Risk
  LOW_STOCK_KG: envNumber('NOTIF_LOW_STOCK_KG', 50),
  SIGNIFICANT_STOCK_LOSS_KG: envNumber('NOTIF_SIGNIFICANT_STOCK_LOSS_KG', 25),

  // Finance & Banking
  LOW_BANK_BALANCE_ETB: envNumber('NOTIF_LOW_BANK_BALANCE_ETB', 50000),
  SIGNIFICANT_BANK_TX_ETB: envNumber('NOTIF_SIGNIFICANT_BANK_TX_ETB', 100000),
  SIGNIFICANT_CUSTOMER_PAYMENT_ETB: envNumber('NOTIF_SIGNIFICANT_CUSTOMER_PAYMENT_ETB', 25000),
  HIGH_VALUE_ORDER_ETB: envNumber('NOTIF_HIGH_VALUE_ORDER_ETB', 50000),

  // Packaging & Production
  SIGNIFICANT_PACKAGING_LOSS_PCT: envNumber('NOTIF_SIGNIFICANT_PACKAGING_LOSS_PCT', 5),

  // Overdue Approval & Stalled Workflow Escalation Windows (hours)
  APPROVAL_REMINDER_HOURS: envNumber('NOTIF_APPROVAL_REMINDER_HOURS', 24),
  APPROVAL_ESCALATION_HOURS: envNumber('NOTIF_APPROVAL_ESCALATION_HOURS', 48),
  STALLED_RECEIVING_HOURS: envNumber('NOTIF_STALLED_RECEIVING_HOURS', 48),
  STALLED_ROASTING_HOURS: envNumber('NOTIF_STALLED_ROASTING_HOURS', 24),
  OVERDUE_DELIVERY_HOURS: envNumber('NOTIF_OVERDUE_DELIVERY_HOURS', 24),
} as const;
