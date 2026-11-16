import { IsString, IsNotEmpty, IsNumber, IsPositive, IsOptional, IsInt, Min } from 'class-validator';
export class CreateLotDto {
  @IsOptional() @IsString() lotNo?: string;
  @IsString() @IsNotEmpty() originId: string;
  @IsString() @IsNotEmpty() warehouseId: string;
  @IsOptional() @IsString() type?: string;
  @IsNumber() @IsPositive() totalWeightKg: number;
  @IsOptional() @IsNumber() @IsPositive() pricePerKg?: number;
  @IsOptional() @IsInt() @Min(2000) harvestYear?: number;
  @IsOptional() @IsString() grade?: string;
  @IsOptional() @IsString() processingMethod?: string;
  @IsOptional() @IsString() notes?: string;
}
