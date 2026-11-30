export declare class CreateInspectionDto {
    receivingRecordId: string;
    originId?: string;
    sampleWeightG?: number;
    sampleWeightGrams?: number;
    inspectionDuration?: number;
    primaryDefects: number;
    secondaryDefects: number;
    moisturePercent: number;
    colorRating?: number;
    smellRating?: number;
    foreignMatter?: boolean;
    notes?: string;
}
