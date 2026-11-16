import { IsNumber, IsOptional, Min, Max } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class SubmitCuppingScoreDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) fragranceAroma?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) flavor?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) aftertaste?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) acidity?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) body?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) balance?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) uniformity?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) cleanCup?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) sweetness?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 10 }) @IsOptional() @IsNumber() @Min(0) @Max(10) overall?: number;
  @ApiPropertyOptional({ minimum: 0 }) @IsOptional() @IsNumber() @Min(0) defectsPenalty?: number;
  @ApiPropertyOptional() @IsOptional() notes?: string;
}
