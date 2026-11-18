import { Module } from '@nestjs/common';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';
import { SupplierEvaluationsService } from './supplier-evaluations.service';

@Module({
  controllers: [SuppliersController],
  providers: [SuppliersService, SupplierEvaluationsService],
  exports: [SuppliersService, SupplierEvaluationsService],
})
export class SuppliersModule {}
