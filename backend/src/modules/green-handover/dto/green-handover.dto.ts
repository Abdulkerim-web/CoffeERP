import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoastLevel } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class GreenHandoverLotAllocationDto {
  @ApiProperty()
  @IsString()
  lotId: string;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  quantityKg: number;
}

export class DispatchGreenHandoverDto {
  @ApiProperty()
  @IsString()
  orderId: string;

  @ApiProperty()
  @IsString()
  orderLineItemId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  roasterId?: string;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  dispatchedWeightKg: number;

  @ApiProperty({ type: [GreenHandoverLotAllocationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GreenHandoverLotAllocationDto)
  lots: GreenHandoverLotAllocationDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class VerifyGreenHandoverDto {
  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  receivedWeightKg: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ResolveGreenDiscrepancyDto {
  @ApiProperty({ enum: ['ACCEPT_ROASTER_WEIGHT', 'RECOUNT_CONFIRMED', 'RETURN_TO_STOREKEEPER'] })
  @IsIn(['ACCEPT_ROASTER_WEIGHT', 'RECOUNT_CONFIRMED', 'RETURN_TO_STOREKEEPER'])
  outcome: 'ACCEPT_ROASTER_WEIGHT' | 'RECOUNT_CONFIRMED' | 'RETURN_TO_STOREKEEPER';

  @ApiPropertyOptional({ minimum: 0.01 })
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  authorizedWeightKg?: number;

  @ApiProperty({ minLength: 5 })
  @IsString()
  @MinLength(5)
  reason: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReportGreenShortageDto {
  @ApiProperty()
  @IsString()
  orderId: string;

  @ApiProperty()
  @IsString()
  orderLineItemId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class DispatchReserveReplenishmentDto {
  @ApiProperty()
  @IsString()
  originId: string;

  @ApiProperty({ enum: RoastLevel })
  @IsEnum(RoastLevel)
  roastLevel: RoastLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  roasterId?: string;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  dispatchedWeightKg: number;

  @ApiProperty({ type: [GreenHandoverLotAllocationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GreenHandoverLotAllocationDto)
  lots: GreenHandoverLotAllocationDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReturnHandoverForCorrectionDto {
  @ApiProperty({ minLength: 5 })
  @IsString()
  @MinLength(5)
  reason: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ResubmitHandoverDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  roasterId?: string;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  dispatchedWeightKg: number;

  @ApiProperty({ type: [GreenHandoverLotAllocationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GreenHandoverLotAllocationDto)
  lots: GreenHandoverLotAllocationDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
