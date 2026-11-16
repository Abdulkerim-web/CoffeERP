import { Controller, Get, Put, Param, Query, UseGuards, Delete } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get my notifications with optional type filter' })
  async findMine(
    @CurrentUser('id') userId: string,
    @Query() query: PaginationDto,
    @Query('type') type?: string,
  ) {
    return this.notificationsService.findMyNotifications(userId, { ...query, type });
  }

  @Get('count')
  @ApiOperation({ summary: 'Get unread notification count' })
  async unreadCount(@CurrentUser('id') userId: string) {
    const count = await this.notificationsService.getUnreadCount(userId);
    return { success: true, data: { count }, message: 'Unread count retrieved' };
  }

  @Get('count-by-type')
  @ApiOperation({ summary: 'Get notification count grouped by type' })
  async countByType(@CurrentUser('id') userId: string) {
    const countByType = await this.notificationsService.getCountByType(userId);
    return { success: true, data: countByType, message: 'Count by type retrieved' };
  }

  @Put(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markRead(@Param('id') id: string, @CurrentUser('id') userId: string) {
    const data = await this.notificationsService.markRead(id, userId);
    return { success: true, data, message: 'Notification marked as read' };
  }

  @Put('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read, optionally filter by type' })
  async markAllRead(
    @CurrentUser('id') userId: string,
    @Query('type') type?: string,
  ) {
    await this.notificationsService.markAllRead(userId, type);
    return { success: true, data: null, message: type ? `All ${type} notifications marked as read` : 'All notifications marked as read' };
  }

  @Delete('read')
  @ApiOperation({ summary: 'Delete all read notifications' })
  async deleteRead(@CurrentUser('id') userId: string) {
    await this.notificationsService.deleteRead(userId);
    return { success: true, data: null, message: 'Read notifications deleted' };
  }

  @Delete('all')
  @ApiOperation({ summary: 'Delete all notifications' })
  async deleteAll(@CurrentUser('id') userId: string) {
    await this.notificationsService.deleteAll(userId);
    return { success: true, data: null, message: 'All notifications deleted' };
  }
}
