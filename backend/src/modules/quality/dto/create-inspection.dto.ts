import { IsString, IsNotEmpty, IsNumber, IsOptional, IsBoolean, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreateInspectionDto {
  @ApiProperty() @IsString() @IsNotEmpty() receivingRecordId: string;
  /** Ignored as a source of truth. The server copies origin from the receiving record's purchase order. */
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (value === '' || value === null ? undefined : value))
  @IsString()
  originId?: string;
  @ApiPropertyOptional({ example: 300 }) @IsOptional() @IsNumber() sampleWeightG?: number;
  @ApiPropertyOptional({ example: 300 }) @IsOptional() @IsNumber() sampleWeightGrams?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) inspectionDuration?: number;
  @ApiProperty({ example: 3 }) @IsNumber() @Min(0) primaryDefects: number;
  @ApiProperty({ example: 5 }) @IsNumber() @Min(0) secondaryDefects: number;
  @ApiProperty({ example: 11.5 }) @IsNumber() moisturePercent: number;
  @ApiPropertyOptional({ example: 4, minimum: 1, maximum: 5 }) @IsOptional() @IsNumber() @Min(1) @Max(5) colorRating?: number;
  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 5 }) @IsOptional() @IsNumber() @Min(1) @Max(5) smellRating?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() foreignMatter?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
