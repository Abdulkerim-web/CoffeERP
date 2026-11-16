import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoastLevel } from '@prisma/client';

export class CreateCuppingDto {
  @ApiProperty() @IsString() @IsNotEmpty() originId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() inventoryLotId?: string;
  @ApiProperty({ enum: RoastLevel }) @IsEnum(RoastLevel) roastLevel: RoastLevel;
}
