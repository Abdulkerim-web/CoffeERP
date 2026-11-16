import { IsString, IsNotEmpty, IsOptional, IsEmail, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSupplierDto {
  @ApiProperty({ example: 'Yirgacheffe Farmers Coop' })
  @IsString() @IsNotEmpty() @MaxLength(200)
  name: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  contactPerson?: string;

  @ApiPropertyOptional() @IsOptional() @IsEmail()
  email?: string;

  @ApiProperty({ example: '+251911000000' })
  @IsString() @IsNotEmpty()
  phone: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Sidama' }) @IsOptional() @IsString()
  region?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  taxId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  bankName?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  bankAccountNo?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  notes?: string;
}
