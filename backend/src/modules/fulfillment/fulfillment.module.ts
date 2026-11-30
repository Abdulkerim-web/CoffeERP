import { Module, Global } from '@nestjs/common';
import { FulfillmentController } from './fulfillment.controller';
import { FulfillmentService } from './fulfillment.service';
import { SalesCommissionsModule } from '../sales-commissions/sales-commissions.module';

@Global()
@Module({
  imports: [SalesCommissionsModule],
  controllers: [FulfillmentController],
  providers: [FulfillmentService],
  exports: [FulfillmentService],
})
export class FulfillmentModule {}
