import { Module } from '@nestjs/common';
import { SalesCommissionsController } from './sales-commissions.controller';
import { SalesCommissionsService } from './sales-commissions.service';

@Module({
  controllers: [SalesCommissionsController],
  providers: [SalesCommissionsService],
  exports: [SalesCommissionsService],
})
export class SalesCommissionsModule {}
