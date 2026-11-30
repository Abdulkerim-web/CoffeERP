import { IsString, IsNotEmpty, IsOptional, IsArray, ValidateNested, IsNumber, IsPositive, IsEnum, IsDateString, IsIn, Min, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { RoastLevel } from '@prisma/client';

export class OrderLineItemDto {
  @ApiProperty({ enum: ['WHOLE_BEAN', 'GROUND'], description: 'Product form: Whole Roasted Beans or Ground Coffee' })
  @IsString()
  @IsIn(['WHOLE_BEAN', 'GROUND'])
  productForm: 'WHOLE_BEAN' | 'GROUND';

  @ApiProperty({ description: 'Authoritative Coffee Origin ID' })
  @IsString()
  @IsNotEmpty()
  originId: string;

  @ApiProperty({ enum: RoastLevel, description: 'Roast level of finished coffee product' })
  @IsEnum(RoastLevel)
  roastLevel: RoastLevel;

  @ApiProperty({ description: 'Package Size ID (e.g. 500g, 1kg, 2kg, 5kg)' })
  @IsString()
  @IsNotEmpty()
  packageSizeId: string;

  @ApiPropertyOptional({ description: 'Packaging Material ID (Transparent plastic packaging or Standard packaging)' })
  @IsOptional()
  @IsString()
  packagingMaterialId?: string;

  @ApiProperty({ example: 20, description: 'Quantity of finished coffee packages (bags) ordered' })
  @IsNumber()
  @IsPositive()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 850.0, description: 'Authoritative unit price per finished package (ETB)' })
  @IsNumber()
  @IsPositive()
  unitPrice: number;

  @ApiPropertyOptional({ description: 'Total line weight in kg (calculated automatically if omitted)' })
  @IsOptional()
  @IsNumber()
  weightKg?: number;
}

export class CreateOrderDto {
  @ApiProperty({ description: 'Customer ID' })
  @IsString()
  @IsNotEmpty()
  customerId: string;

  @ApiPropertyOptional({ description: 'Optional Customer Branch ID' })
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Requested customer delivery date' })
  @IsOptional()
  @IsDateString()
  deliveryDate?: string;

  @ApiPropertyOptional({ description: 'Delivery destination address' })
  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @ApiPropertyOptional({ description: 'Special customer handling / delivery instructions' })
  @IsOptional()
  @IsString()
  customerInstructions?: string;

  @ApiPropertyOptional({ example: 'NET_30', description: 'Commercial payment terms (e.g. NET_30, IMMEDIATE, CREDIT)' })
  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @ApiPropertyOptional({ description: 'Internal order notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ default: false, description: 'Submit directly for Manager review (sets status to PENDING_APPROVAL)' })
  @IsOptional()
  @IsBoolean()
  submitForApproval?: boolean;

  @ApiPropertyOptional({ default: false, description: 'Urgent priority order (eligible roasted orders up to 20 kg)' })
  @IsOptional()
  @IsBoolean()
  isUrgent?: boolean;

  @ApiProperty({ type: [OrderLineItemDto], description: 'Order product line items' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderLineItemDto)
  lineItems: OrderLineItemDto[];
}
