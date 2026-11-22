import { IsNumber, IsPositive, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CompleteGrindingJobDto {
  @ApiPropertyOptional({ description: 'Actual roasted coffee input in kg (defaults to sum of allocated lots if omitted)' })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  actualInputKg?: number;

  @ApiProperty({ description: 'Actual ground coffee output in kg (cannot exceed input)' })
  @IsNumber()
  @IsPositive()
  actualOutputKg: number;

  @ApiPropertyOptional({ description: 'Destination warehouse ID for ground coffee (defaults to WH-GROUND)' })
  @IsString()
  @IsOptional()
  warehouseId?: string;

  @ApiPropertyOptional({ description: 'Completion notes or quality observations' })
  @IsString()
  @IsOptional()
  notes?: string;
}

