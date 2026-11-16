import { IsString, IsNotEmpty, IsOptional, IsArray, ValidateNested, IsNumber, IsPositive, IsEnum, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { RoastLevel } from '@prisma/client';

export class OrderLineItemDto {
  @ApiProperty() @IsString() @IsNotEmpty() originId: string;
  @ApiProperty({ enum: RoastLevel }) @IsEnum(RoastLevel) roastLevel: RoastLevel;
  @ApiProperty() @IsString() @IsNotEmpty() packageSizeId: string;
  @ApiProperty({ example: 10 }) @IsNumber() @IsPositive() quantity: number;
  @ApiProperty({ example: 2.5 }) @IsNumber() @IsPositive() weightKg: number;
  @ApiProperty({ example: 650 }) @IsNumber() @IsPositive() unitPrice: number;
}

export class CreateOrderDto {
  @ApiProperty() @IsString() @IsNotEmpty() customerId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() branchId?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() deliveryDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() deliveryAddress?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiProperty({ type: [OrderLineItemDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => OrderLineItemDto)
  lineItems?: OrderLineItemDto[];
}
