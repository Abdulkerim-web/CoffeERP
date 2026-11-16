import { IsString, IsNotEmpty, IsNumber, IsPositive, IsDateString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExpenseDto {
  @ApiProperty() @IsString() @IsNotEmpty() categoryId: string;
  @ApiProperty({ example: 'Office supplies for roasting department' }) @IsString() @IsNotEmpty() description: string;
  @ApiProperty({ example: 4500 }) @IsNumber() @IsPositive() amount: number;
  @ApiProperty({ example: '2026-11-11' }) @IsDateString() expenseDate: string;
  @ApiPropertyOptional() @IsOptional() @IsString() receiptUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
