import { Module } from '@nestjs/common';
import { SupplierPortalController } from './supplier-portal.controller';
import { SupplierPortalService } from './supplier-portal.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SupplierPortalController],
  providers: [SupplierPortalService],
  exports: [SupplierPortalService],
})
export class SupplierPortalModule {}
