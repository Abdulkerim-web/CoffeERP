import {
  IsString, IsOptional, IsNumber, Min, IsIn, IsBoolean, ValidateIf, IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PortalAdminCreatePriceDto {
  @ApiProperty({ description: 'CoffeeOrigin ID' })
  @IsString()
  originId: string;

  @ApiProperty({ enum: ['RAW', 'ROASTED'] })
  @IsIn(['RAW', 'ROASTED'])
  productCategory: string;

  @ApiPropertyOptional({ enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'], {
    message: 'Roast level (LIGHT, MEDIUM, MEDIUM_DARK, DARK) is required for ROASTED coffee.',
  })
  roastLevel?: string;

  @ApiPropertyOptional({ enum: ['WHOLE_BEAN', 'GROUND'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['WHOLE_BEAN', 'GROUND'], {
    message: 'Product form (WHOLE_BEAN, GROUND) is required for ROASTED coffee.',
  })
  productForm?: string;

  @ApiPropertyOptional({ enum: ['BRANDED', 'TRANSPARENT'] })
  @ValidateIf((o) => o.productCategory === 'ROASTED')
  @IsIn(['BRANDED', 'TRANSPARENT'], {
    message: 'Packaging type (BRANDED, TRANSPARENT) is required for ROASTED coffee.',
  })
  packagingTier?: string;

  @ApiProperty({ description: 'Price per kg in ETB', minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  pricePerKg: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Optional effective start date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;
}

export class PortalAdminUpdatePriceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  pricePerKg?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Optional effective start date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;
}

export class PortalAdminCreateUserDto {
  @ApiProperty({ example: 'buyer@cafename.et' })
  @IsString()
  email: string;

  @ApiProperty({ example: 'Buyer Name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: '+251911000000' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'TempPass123!', description: 'Initial password' })
  @IsString()
  password: string;
}

export class PortalAdminToggleAccessDto {
  @ApiProperty()
  @IsBoolean()
  portalIsActive: boolean;
}
