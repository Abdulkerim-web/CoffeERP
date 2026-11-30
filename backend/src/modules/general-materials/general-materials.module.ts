import { Module } from '@nestjs/common';
import { GeneralMaterialsController } from './general-materials.controller';
import { GeneralMaterialsService } from './general-materials.service';

@Module({
  controllers: [GeneralMaterialsController],
  providers: [GeneralMaterialsService],
  exports: [GeneralMaterialsService],
})
export class GeneralMaterialsModule {}
