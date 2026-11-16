import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { FarmsService } from './farms.service';

@ApiTags('Farms')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'farms', version: '1' })
export class FarmsController {
  constructor(private readonly svc: FarmsService) {}

  @Get() @ApiOperation({ summary: 'Get all farm origins with GPS and stock data' })
  async farms() { return { success:true, data: await this.svc.getFarms(), message:'Farms retrieved' }; }

  @Get('stats') @ApiOperation({ summary: 'Origin performance stats' })
  async stats() { return { success:true, data: await this.svc.getOriginStats(), message:'Stats retrieved' }; }

  @Get('traceability/:lotId') @ApiOperation({ summary: 'Full traceability chain for a lot' })
  async trace(@Param('lotId') lotId: string) { return { success:true, data: await this.svc.getTraceability(lotId), message:'Traceability retrieved' }; }
}
