import { IsString, IsNotEmpty, IsOptional, IsEmail, IsNumber, IsPositive, Min, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCustomerDto {
  @ApiProperty({ example: 'Addis Aroma Cafe' }) @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @ApiPropertyOptional({ example: 'Abebe Bikila' }) @IsOptional() @IsString() contactPerson?: string;
  @ApiPropertyOptional({ example: 'CAFE', enum: ['CAFE', 'HOTEL', 'RESTAURANT', 'COFFEE_SHOP', 'WHOLESALER', 'OTHER'] }) @IsOptional() @IsString() businessType?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiProperty({ example: '+251911000000' }) @IsString() @IsNotEmpty() phone: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional({ example: 'Addis Ababa' }) @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() tinNumber?: string;
  @ApiPropertyOptional({ example: 'GOOD_STANDING', enum: ['GOOD_STANDING', 'CREDIT_HOLD', 'RESTRICTED', 'OVERDUE'] }) @IsOptional() @IsString() creditStatus?: string;
  @ApiPropertyOptional({ example: 50000, default: 0 }) @IsOptional() @IsNumber() @Min(0) creditLimit?: number;
  @ApiPropertyOptional({ example: 30, default: 30 }) @IsOptional() @IsNumber() @IsPositive() paymentTermsDays?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
