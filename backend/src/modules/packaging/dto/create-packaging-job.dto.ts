import { IsString, IsNotEmpty, IsEnum, IsNumber, IsPositive, IsOptional, IsArray, ValidateNested, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoastLevel } from '@prisma/client';

export class PackingJobLotItemDto {
  @ApiProperty({ description: 'ID of the source bulk coffee inventory lot (ROASTED or GROUND)' })
  @IsString()
  @IsNotEmpty()
  lotId: string;

  @ApiProperty({ description: 'Quantity (kg) allocated from this bulk lot' })
  @IsNumber()
  @IsPositive()
  quantityKg: number;
}

export class CreatePackagingJobDto {
  @ApiProperty({ enum: ['WHOLE_BEAN', 'GROUND'], description: 'Product form to package: WHOLE_BEAN or GROUND' })
  @IsString()
  @IsIn(['WHOLE_BEAN', 'GROUND'])
  productForm: 'WHOLE_BEAN' | 'GROUND';

  @ApiProperty({ description: 'Coffee Origin ID (single origin constraint strictly enforced)' })
  @IsString()
  @IsNotEmpty()
  originId: string;

  @ApiProperty({ enum: RoastLevel, description: 'Roast level of coffee to package (single roast level constraint)' })
  @IsEnum(RoastLevel)
  @IsNotEmpty()
  roastLevel: RoastLevel;

  @ApiProperty({ description: 'Package Size ID (e.g. 500g, 1kg, 2kg, 5kg)' })
  @IsString()
  @IsNotEmpty()
  packageSizeId: string;

  @ApiProperty({ description: 'Packaging Material ID (Transparent plastic packaging or Standard packaging)' })
  @IsString()
  @IsNotEmpty()
  materialId: string;

  @ApiProperty({ description: 'Planned number of finished packages (bags) to produce' })
  @IsNumber()
  @IsPositive()
  plannedQuantity: number;

  @ApiPropertyOptional({ description: 'Planned total bulk coffee weight (kg)' })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  plannedCoffeeWeightKg?: number;

  @ApiPropertyOptional({ description: 'Packaging notes or special customer branding instructions' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ type: [PackingJobLotItemDto], description: 'List of source bulk coffee lots allocated for this packaging job' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackingJobLotItemDto)
  lots: PackingJobLotItemDto[];
}

