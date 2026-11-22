import { IsNumber, IsPositive, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CompletePackagingJobDto {
  @ApiProperty({ description: 'Actual number of successfully completed packages (bags)' })
  @IsNumber()
  @IsPositive()
  actualQuantity: number;

  @ApiPropertyOptional({ description: 'Number of damaged, torn, or defective packages during the run' })
  @IsNumber()
  @Min(0)
  @IsOptional()
  damagedPackages?: number;

  @ApiPropertyOptional({ description: 'Actual bulk coffee weight consumed (kg) (defaults to planned weight if omitted)' })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  actualCoffeeConsumedKg?: number;

  @ApiPropertyOptional({ description: 'Destination warehouse ID for finished goods (defaults to WH-FINISHED)' })
  @IsString()
  @IsOptional()
  warehouseId?: string;

  @ApiPropertyOptional({ description: 'Operational completion notes or packaging observations' })
  @IsString()
  @IsOptional()
  notes?: string;
}

