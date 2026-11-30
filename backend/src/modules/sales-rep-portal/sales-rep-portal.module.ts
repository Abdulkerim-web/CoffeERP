import { Module } from '@nestjs/common';
import { SalesRepPortalController } from './sales-rep-portal.controller';
import { SalesRepPortalService } from './sales-rep-portal.service';
import { SalesCommissionsModule } from '../sales-commissions/sales-commissions.module';

@Module({
  imports: [SalesCommissionsModule],
  controllers: [SalesRepPortalController],
  providers: [SalesRepPortalService],
})
export class SalesRepPortalModule {}
