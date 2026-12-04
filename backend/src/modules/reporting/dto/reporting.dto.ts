import { IsDateString, IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export class ReportingFilterDto {
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;

  @IsOptional()
  @IsString()
  customerId?: string;
}

export class DashboardQueryDto {
  @IsOptional()
  @IsString()
  dashboardId?: string;

  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;
}

export class ExportReportDto {
  @IsString()
  @IsIn(['sales', 'inventory', 'quality', 'financial', 'roasting'])
  reportType: 'sales' | 'inventory' | 'quality' | 'financial' | 'roasting';

  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;

  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;
}

