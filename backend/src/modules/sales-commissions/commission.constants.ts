/**
 * Central Sales Commission Configuration & Precision Arithmetic Helpers.
 *
 * Commission rate is 4% (400 basis points) of actual money received from
 * customers attributed to a sales representative.
 */

export const SALES_COMMISSION_RATE_PERCENT = 4;
export const SALES_COMMISSION_RATE_BPS = 400; // 4% = 400 / 10000
export const SALES_COMMISSION_RATE_DECIMAL = 0.04;
export const SALES_COMMISSION_SETTING_KEY = 'sales_commission_rate_bps';

/**
 * Round a currency amount to 2 decimal places using integer-cent rounding.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculate commission using integer-cent arithmetic to avoid IEEE-754 drift.
 * Example: 12345.67 * 4% = 493.8268 -> 493.83 (standard half-up rounding to 2 decimals).
 */
export function calculateCommissionAmount(
  paymentAmount: number,
  rateBps: number = SALES_COMMISSION_RATE_BPS,
): number {
  const paymentCents = Math.round(paymentAmount * 100);
  const commissionCents = Math.round((paymentCents * rateBps) / 10000);
  return commissionCents / 100;
}
