import { RoastLevel } from '@prisma/client';
export declare class PackingJobLotItemDto {
    lotId: string;
    quantityKg: number;
}
export declare class CreatePackagingJobDto {
    productForm: 'WHOLE_BEAN' | 'GROUND';
    originId: string;
    roastLevel: RoastLevel;
    packageSizeId: string;
    materialId: string;
    plannedQuantity: number;
    plannedCoffeeWeightKg?: number;
    notes?: string;
    lots: PackingJobLotItemDto[];
}
