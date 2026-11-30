import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationEscalationService } from './notification-escalation.service';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationEscalationService],
  exports: [NotificationsService, NotificationEscalationService],
})
export class NotificationsModule {}
