import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNumber,
  Min,
  IsIn,
  ArrayMinSize,
  ValidateIf,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PortalOrderLineDto {
  @ApiProperty({ description: 'CoffeeOrigin ID' })
  @IsString()
  originId: string;

  @ApiProperty({ enum: ['RAW', 'ROASTED'] })
  @IsIn(['RAW', 'ROASTED'])
  productCategory: 'RAW' | 'ROASTED';

  @ApiPropertyOptional({ enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'], {
    message: 'Roast level (LIGHT, MEDIUM, MEDIUM_DARK, DARK) is required for roasted coffee.',
  })
  roastLevel?: string;

  @ApiPropertyOptional({ enum: ['WHOLE_BEAN', 'GROUND'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['WHOLE_BEAN', 'GROUND'], {
    message: 'Product form (WHOLE_BEAN, GROUND) is required for roasted coffee.',
  })
  productForm?: string;

  @ApiPropertyOptional({ enum: ['BRANDED', 'TRANSPARENT'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['BRANDED', 'TRANSPARENT'], {
    message: 'Packaging type (BRANDED, TRANSPARENT) is required for roasted coffee.',
  })
  packagingTier?: string;

  @ApiProperty({ description: 'Quantity in kg', minimum: 1 })
  @IsNumber()
  @Min(1)
  quantityKg: number;
}

export class PortalCreateOrderDto {
  @ApiProperty({ type: [PortalOrderLineDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Order must contain at least one line item.' })
  @ValidateNested({ each: true })
  @Type(() => PortalOrderLineDto)
  lines: PortalOrderLineDto[];

  @ApiPropertyOptional({ enum: ['DELIVERY', 'PICKUP'], default: 'DELIVERY' })
  @IsOptional()
  @IsIn(['DELIVERY', 'PICKUP'])
  fulfillmentType?: 'DELIVERY' | 'PICKUP';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerInstructions?: string;

  @ApiPropertyOptional({ description: 'CustomerBranch ID for delivery' })
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Urgent order request (roasted coffee up to 20 kg)' })
  @IsOptional()
  @IsBoolean()
  isUrgent?: boolean;
}
