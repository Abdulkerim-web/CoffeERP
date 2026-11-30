import { IsString, IsNotEmpty, IsNumber, IsPositive, IsDateString, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExpenseDto {
  @ApiProperty() @IsString() @IsNotEmpty() categoryId: string;
  @ApiProperty({ example: 'Office supplies for roasting department' }) @IsString() @IsNotEmpty() description: string;
  @ApiProperty({ example: 4500 }) @Type(() => Number) @IsNumber() @IsPositive() amount: number;
  @ApiProperty({ example: '2026-11-11' }) @IsDateString() expenseDate: string;
  @ApiPropertyOptional({ example: 'ETB' }) @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional({ example: 'BANK_TRANSFER' }) @IsOptional() @IsString() paymentMethod?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() bankAccountId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() bankTxRef?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() receiptUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
