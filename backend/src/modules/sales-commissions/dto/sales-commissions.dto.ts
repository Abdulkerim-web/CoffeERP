import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CommissionAllocationItemDto {
  @ApiProperty()
  @IsUUID()
  salesCommissionId: string;

  @ApiProperty({ example: 1500 })
  @IsNumber()
  @IsPositive()
  amount: number;
}

export class PayCommissionDto {
  @ApiProperty()
  @IsUUID()
  salesRepresentativeId: string;

  @ApiProperty({ example: 6000 })
  @IsNumber()
  @IsPositive()
  totalAmount: number;

  @ApiProperty({ example: 'BANK_TRANSFER' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  paymentMethod: string;

  @ApiPropertyOptional({ example: 'FT-2026-00981' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @ApiPropertyOptional({ example: 'Monthly commission settlement' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({ type: [CommissionAllocationItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CommissionAllocationItemDto)
  allocations?: CommissionAllocationItemDto[];
}

export class ReverseCommissionDto {
  @ApiProperty({ example: 'Customer payment reversed / voided' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
