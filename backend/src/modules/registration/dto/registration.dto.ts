import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const ALLOWED_BUSINESS_TYPES = [
  'CAFE',
  'RESTAURANT',
  'HOTEL',
  'DISTRIBUTOR',
  'RETAILER',
  'OTHER',
] as const;

export class CreateCustomerRegistrationDto {
  @ApiProperty({ example: 'Addis Roastery & Cafe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  businessName: string;

  @ApiProperty({ enum: ALLOWED_BUSINESS_TYPES, example: 'CAFE' })
  @IsString()
  @IsIn(ALLOWED_BUSINESS_TYPES)
  businessType: string;

  @ApiPropertyOptional({ example: '0012345678' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  tinNumber?: string;

  @ApiProperty({ example: 'Bole Sub-City, Woreda 03, House 120' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  address: string;

  @ApiProperty({ example: 'Addis Ababa' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  city: string;

  @ApiProperty({ example: 'Abebe Bikila' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  contactName: string;

  @ApiProperty({ example: 'orders@addiscafe.et' })
  @IsEmail()
  @MaxLength(150)
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase().trim() : value))
  email: string;

  @ApiProperty({ example: '+251911223344' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone: string;

  @ApiPropertyOptional({ example: '+251911998877' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  alternatePhone?: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  confirmPassword: string;

  @ApiPropertyOptional({ example: 'Looking to order 50kg roasted beans weekly.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  message?: string;

  @ApiPropertyOptional({ example: 'SR-003', description: 'Optional Sales Representative ID if introduced by a rep' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() || undefined : value))
  salesRepCode?: string;
}

export class ReviewRegistrationDto {
  @ApiPropertyOptional({ example: 'Verified TIN and business license.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
