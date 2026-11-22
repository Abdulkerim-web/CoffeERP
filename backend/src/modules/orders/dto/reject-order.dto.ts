import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectOrderDto {
  @ApiProperty({ description: 'Mandatory reason explaining why the order was rejected by management', example: 'Credit limit exceeded and insufficient finished goods stock.' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Rejection reason must be at least 5 characters explaining the decision.' })
  reason: string;
}

