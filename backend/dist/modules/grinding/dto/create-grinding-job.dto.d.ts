import { RoastLevel } from '@prisma/client';
export declare class GrindingJobLotItemDto {
    lotId: string;
    quantityKg: number;
}
export declare class CreateGrindingJobDto {
    originId: string;
    roastLevel: RoastLevel;
    plannedInputKg: number;
    grindSize?: string;
    machineId?: string;
    assignedOperatorId?: string;
    scheduledAt?: string | Date;
    notes?: string;
    lots: GrindingJobLotItemDto[];
}
