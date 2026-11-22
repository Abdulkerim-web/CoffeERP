import { IsNumber, IsPositive, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReplenishMaterialDto {
  @ApiProperty({ description: 'Quantity of packaging material units/bags received to replenish stock' })
  @IsNumber()
  @IsPositive()
  quantity: number;

  @ApiPropertyOptional({ description: 'Unit cost per packaging material item (ETB)' })
  @IsNumber()
  @IsPositive()
  @IsOptional()
  unitCost?: number;

  @ApiPropertyOptional({ description: 'Replenishment or purchase order reference notes' })
  @IsString()
  @IsOptional()
  notes?: string;
}

