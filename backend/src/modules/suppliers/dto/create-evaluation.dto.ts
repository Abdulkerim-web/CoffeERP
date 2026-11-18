import { IsString, IsInt, IsOptional, Min, Max } from 'class-validator';

export class CreateEvaluationDto {
  @IsString()
  supplierId: string;

  @IsString()
  @IsOptional()
  purchaseOrderId?: string;

  @IsString()
  @IsOptional()
  receivingRecordId?: string;

  @IsInt()
  @Min(1)
  @Max(5)
  beanQualityRating: number;

  @IsInt()
  @Min(1)
  @Max(5)
  serviceRating: number;

  @IsInt()
  @Min(1)
  @Max(5)
  timelinessRating: number;

  @IsString()
  @IsOptional()
  comments?: string;
}
