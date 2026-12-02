import { Module } from '@nestjs/common';
import { LegalModule } from '../legal/legal.module';
import {
  EnrollmentsController,
  PublicEnrollmentsController,
} from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';

@Module({
  imports: [LegalModule],
  controllers: [PublicEnrollmentsController, EnrollmentsController],
  providers: [EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
