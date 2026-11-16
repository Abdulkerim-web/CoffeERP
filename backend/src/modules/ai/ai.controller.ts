import { Controller, Get, Post, Body, UseGuards, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AiService } from './ai.service';

@ApiTags('AI Assistant')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'ai', version: '1' })
export class AiController {
  constructor(private readonly svc: AiService) {}

  @Get('insights')
  @ApiOperation({ summary: 'Get AI-generated business insights' })
  async getInsights() {
    return { success: true, data: await this.svc.getInsights(), message: 'Insights retrieved' };
  }

  @Post('chat')
  @HttpCode(200)
  @ApiOperation({ summary: 'Conversational chat with ERP AI assistant' })
  async chat(
    @Body('message') message: string,
    @Body('history') history: Array<{ role: string; content: string }>,
    @CurrentUser('id') userId: string,
  ) {
    if (!message?.trim()) {
      return { success: false, data: null, message: 'Message is required' };
    }
    const result = await this.svc.chat(message.trim(), userId, history || []);
    return { success: true, data: result, message: 'Response generated' };
  }
}
