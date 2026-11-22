import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class StartGrindingJobDto {
  @ApiPropertyOptional({ description: 'Machine ID used for grinding' })
  @IsString()
  @IsOptional()
  machineId?: string;

  @ApiPropertyOptional({ description: 'Grind size / setting applied' })
  @IsString()
  @IsOptional()
  grindSize?: string;

  @ApiPropertyOptional({ description: 'Assigned operator user ID' })
  @IsString()
  @IsOptional()
  assignedOperatorId?: string;

  @ApiPropertyOptional({ description: 'Operational notes' })
  @IsString()
  @IsOptional()
  notes?: string;
}

