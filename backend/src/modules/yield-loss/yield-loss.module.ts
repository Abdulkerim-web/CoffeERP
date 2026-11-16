import { Module } from '@nestjs/common';
import { YieldLossController } from './yield-loss.controller';
import { YieldLossService } from './yield-loss.service';

@Module({
  controllers: [YieldLossController],
  providers: [YieldLossService],
  exports: [YieldLossService],
})
export class YieldLossModule {}
