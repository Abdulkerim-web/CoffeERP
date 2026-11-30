import { Module } from '@nestjs/common';
import { SalesRepresentativesController } from './sales-representatives.controller';
import { SalesRepresentativesService } from './sales-representatives.service';

@Module({
  controllers: [SalesRepresentativesController],
  providers: [SalesRepresentativesService],
  exports: [SalesRepresentativesService],
})
export class SalesRepresentativesModule {}
