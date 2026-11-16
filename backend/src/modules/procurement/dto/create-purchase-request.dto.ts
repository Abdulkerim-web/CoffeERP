import { IsString, IsNotEmpty, IsNumber, IsPositive, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePurchaseRequestDto {
  @ApiProperty() @IsString() @IsNotEmpty() supplierId: string;
  @ApiProperty() @IsString() @IsNotEmpty() originId: string;
  @ApiProperty({ example: 500 }) @IsNumber() @IsPositive() quantityKg: number;
  @ApiProperty({ example: 85.5 }) @IsNumber() @IsPositive() estimatedPricePerKg: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
