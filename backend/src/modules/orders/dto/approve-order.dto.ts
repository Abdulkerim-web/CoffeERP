import { IsOptional, IsString, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ApproveOrderDto {
  @ApiPropertyOptional({ description: 'Manager approval notes or authorization observations' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ default: true, description: 'Automatically reserve matching finished goods upon approval' })
  @IsOptional()
  @IsBoolean()
  autoReserve?: boolean;
}

