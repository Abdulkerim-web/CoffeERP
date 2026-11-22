import { Module } from '@nestjs/common';
import { GrindingController } from './grinding.controller';
import { GrindingService } from './grinding.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GrindingController],
  providers: [GrindingService],
  exports: [GrindingService],
})
export class GrindingModule { }

