import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { RoastedHandoverController } from './roasted-handover.controller';
import { RoastedHandoverService } from './roasted-handover.service';

@Module({
  imports: [NotificationsModule],
  controllers: [RoastedHandoverController],
  providers: [RoastedHandoverService],
  exports: [RoastedHandoverService],
})
export class RoastedHandoverModule {}
