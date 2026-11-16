import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { YieldLossService } from './yield-loss.service';

@ApiTags('Yield Loss')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'yield-loss', version: '1' })
export class YieldLossController {
  constructor(private readonly svc: YieldLossService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get yield and loss summary across all production stages' })
  async summary() {
    return { success: true, data: await this.svc.getSummary(), message: 'Yield summary retrieved' };
  }

  @Get('trend')
  @ApiOperation({ summary: 'Get monthly yield trend for 6 months' })
  async trend() {
    return { success: true, data: await this.svc.getTrend(), message: 'Trend retrieved' };
  }
}
