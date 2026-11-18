import { Module } from '@nestjs/common';
import { PurchasingRequestsController } from './purchasing-requests.controller';
import { PurchasingRequestsService } from './purchasing-requests.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [PurchasingRequestsController],
  providers: [PurchasingRequestsService],
  exports: [PurchasingRequestsService],
})
export class PurchasingRequestsModule {}
