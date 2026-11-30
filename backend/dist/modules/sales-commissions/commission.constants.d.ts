export declare const SALES_COMMISSION_RATE_PERCENT = 4;
export declare const SALES_COMMISSION_RATE_BPS = 400;
export declare const SALES_COMMISSION_RATE_DECIMAL = 0.04;
export declare const SALES_COMMISSION_SETTING_KEY = "sales_commission_rate_bps";
export declare function roundCurrency(value: number): number;
export declare function calculateCommissionAmount(paymentAmount: number, rateBps?: number): number;
