import { Module } from '@nestjs/common';
import { RoastingController } from './roasting.controller';
import { RoastingService } from './roasting.service';
@Module({ controllers: [RoastingController], providers: [RoastingService] })
export class RoastingModule {}
