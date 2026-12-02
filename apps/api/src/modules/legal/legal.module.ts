import { Module } from '@nestjs/common';
import { ConsentsService } from './consents.service';
import { LegalController, PublicDataRequestsController } from './legal.controller';
import { LegalService } from './legal.service';

@Module({
  controllers: [LegalController, PublicDataRequestsController],
  providers: [ConsentsService, LegalService],
  exports: [ConsentsService, LegalService],
})
export class LegalModule {}
