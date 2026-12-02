import { Module } from '@nestjs/common';
import { EducatorController } from './educator.controller';
import { EducatorService } from './educator.service';

@Module({
  controllers: [EducatorController],
  providers: [EducatorService],
  exports: [EducatorService],
})
export class EducatorModule {}
