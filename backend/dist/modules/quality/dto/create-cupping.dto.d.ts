import { RoastLevel } from '@prisma/client';
export declare class CreateCuppingDto {
    originId: string;
    inventoryLotId?: string;
    roastLevel: RoastLevel;
}
