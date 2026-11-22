import { IsString, IsNotEmpty, IsEnum, IsNumber, IsPositive, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoastLevel } from '@prisma/client';

export class GrindingJobLotItemDto {
  @ApiProperty({ description: 'ID of the source roasted coffee inventory lot' })
  @IsString()
  @IsNotEmpty()
  lotId: string;

  @ApiProperty({ description: 'Quantity (kg) allocated from this lot' })
  @IsNumber()
  @IsPositive()
  quantityKg: number;
}

export class CreateGrindingJobDto {
  @ApiProperty({ description: 'Coffee Origin ID (single origin constraint strictly enforced)' })
  @IsString()
  @IsNotEmpty()
  originId: string;

  @ApiProperty({ enum: RoastLevel, description: 'Roast level of whole beans to grind (single roast level constraint)' })
  @IsEnum(RoastLevel)
  @IsNotEmpty()
  roastLevel: RoastLevel;

  @ApiProperty({ description: 'Planned input quantity in kg' })
  @IsNumber()
  @IsPositive()
  plannedInputKg: number;

  @ApiPropertyOptional({ description: 'Target grind size / specification (e.g. ESPRESSO, DRIP_FILTER, FRENCH_PRESS, TURKISH, COLD_BREW)' })
  @IsString()
  @IsOptional()
  grindSize?: string;

  @ApiPropertyOptional({ description: 'Grinder machine ID' })
  @IsString()
  @IsOptional()
  machineId?: string;

  @ApiPropertyOptional({ description: 'Assigned operator user ID' })
  @IsString()
  @IsOptional()
  assignedOperatorId?: string;

  @ApiPropertyOptional({ description: 'Scheduled execution date/time' })
  @IsOptional()
  scheduledAt?: string | Date;

  @ApiPropertyOptional({ description: 'Production notes or grinding recipe instructions' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ type: [GrindingJobLotItemDto], description: 'List of roasted coffee lots allocated for this job' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GrindingJobLotItemDto)
  lots: GrindingJobLotItemDto[];
}

