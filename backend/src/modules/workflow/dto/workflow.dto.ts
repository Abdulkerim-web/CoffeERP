import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class WorkflowConditionDto {
  @IsString()
  field!: string;

  @IsIn(['eq', 'gt', 'lt', 'gte', 'lte', 'contains'])
  operator!: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';

  @IsOptional()
  value?: unknown;
}

export class WorkflowStepDto {
  @IsString()
  @MinLength(1)
  id!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsString()
  @MinLength(1)
  action!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => WorkflowConditionDto)
  condition?: WorkflowConditionDto;

  @IsOptional()
  params?: Record<string, unknown>;
}

export class CreateWorkflowDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  id?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  trigger!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => WorkflowConditionDto)
  condition?: WorkflowConditionDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowStepDto)
  steps!: WorkflowStepDto[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateWorkflowDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  trigger?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => WorkflowConditionDto)
  condition?: WorkflowConditionDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowStepDto)
  steps?: WorkflowStepDto[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class TriggerWorkflowDto {
  @IsOptional()
  payload?: Record<string, unknown>;
}

