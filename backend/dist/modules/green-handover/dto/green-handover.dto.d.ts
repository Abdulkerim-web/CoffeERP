import { RoastLevel } from '@prisma/client';
export declare class GreenHandoverLotAllocationDto {
    lotId: string;
    quantityKg: number;
}
export declare class DispatchGreenHandoverDto {
    orderId: string;
    orderLineItemId: string;
    roasterId?: string;
    dispatchedWeightKg: number;
    lots: GreenHandoverLotAllocationDto[];
    notes?: string;
}
export declare class VerifyGreenHandoverDto {
    receivedWeightKg: number;
    notes?: string;
}
export declare class ResolveGreenDiscrepancyDto {
    outcome: 'ACCEPT_ROASTER_WEIGHT' | 'RECOUNT_CONFIRMED' | 'RETURN_TO_STOREKEEPER';
    authorizedWeightKg?: number;
    reason: string;
    notes?: string;
}
export declare class ReportGreenShortageDto {
    orderId: string;
    orderLineItemId: string;
    notes?: string;
}
export declare class DispatchReserveReplenishmentDto {
    originId: string;
    roastLevel: RoastLevel;
    roasterId?: string;
    dispatchedWeightKg: number;
    lots: GreenHandoverLotAllocationDto[];
    notes?: string;
}
export declare class ReturnHandoverForCorrectionDto {
    reason: string;
    notes?: string;
}
export declare class ResubmitHandoverDto {
    roasterId?: string;
    dispatchedWeightKg: number;
    lots: GreenHandoverLotAllocationDto[];
    notes?: string;
}
