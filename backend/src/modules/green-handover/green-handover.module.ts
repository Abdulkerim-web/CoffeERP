import { Module } from '@nestjs/common';
import { GreenHandoverController } from './green-handover.controller';
import { GreenHandoverService } from './green-handover.service';

@Module({
  controllers: [GreenHandoverController],
  providers: [GreenHandoverService],
  exports: [GreenHandoverService],
})
export class GreenHandoverModule {}
