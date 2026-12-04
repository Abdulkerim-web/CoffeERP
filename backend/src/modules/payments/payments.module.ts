import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ChapaController } from './chapa.controller';
import { ChapaService } from './chapa.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { SalesCommissionsModule } from '../sales-commissions/sales-commissions.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [ConfigModule, SalesCommissionsModule, EmailModule],
  // ChapaController MUST precede PaymentsController so /payments/chapa/* is never captured by @Get(':id')
  controllers: [ChapaController, PaymentsController],
  providers: [PaymentsService, ChapaService],
  exports: [PaymentsService, ChapaService],
})
export class PaymentsModule {}
