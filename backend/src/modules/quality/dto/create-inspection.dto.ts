import { IsString, IsNotEmpty, IsNumber, IsOptional, IsBoolean, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInspectionDto {
  @ApiProperty() @IsString() @IsNotEmpty() receivingRecordId: string;
  @ApiProperty() @IsString() @IsNotEmpty() originId: string;
  @ApiPropertyOptional({ example: 300 }) @IsOptional() @IsNumber() sampleWeightG?: number;
  @ApiProperty({ example: 3 }) @IsNumber() @Min(0) primaryDefects: number;
  @ApiProperty({ example: 5 }) @IsNumber() @Min(0) secondaryDefects: number;
  @ApiProperty({ example: 11.5 }) @IsNumber() moisturePercent: number;
  @ApiPropertyOptional({ example: 4, minimum: 1, maximum: 5 }) @IsOptional() @IsNumber() @Min(1) @Max(5) colorRating?: number;
  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 5 }) @IsOptional() @IsNumber() @Min(1) @Max(5) smellRating?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() foreignMatter?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
