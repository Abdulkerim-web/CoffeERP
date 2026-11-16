import { IsString, IsNotEmpty, IsNumber, IsPositive, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateReceivingDto {
  @ApiProperty() @IsString() @IsNotEmpty() supplierId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() purchaseOrderId?: string;
  @ApiProperty({ example: 120 }) @IsNumber() @IsPositive() numberOfBags: number;
  @ApiProperty({ example: 6050 }) @IsNumber() @IsPositive() grossWeightKg: number;
  @ApiPropertyOptional({ example: 50 }) @IsOptional() @IsNumber() @Min(0) tare?: number;
  @ApiPropertyOptional({ example: 11.5 }) @IsOptional() @IsNumber() moisturePercent?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() truckNo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() driverName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
