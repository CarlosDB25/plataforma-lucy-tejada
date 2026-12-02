import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { requestMeta } from '../../common/http/request-meta';
import { CurrentUser, Public } from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { ConsentsService } from './consents.service';
import { LegalService } from './legal.service';
import {
  ConsentAcceptBodySchema,
  DataRequestCreateBodySchema,
  type ConsentAcceptBody,
  type DataRequestCreateBody,
} from './legal.schemas';

@ApiTags('legal')
@Controller('legal')
export class LegalController {
  constructor(private readonly consents: ConsentsService) {}

  @Get('consents')
  @ApiOperation({ summary: 'Estado de consentimientos del usuario autenticado' })
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.consents.status(user.id, user.personId);
  }

  @Post('consents/accept')
  @HttpCode(200)
  @ApiOperation({ summary: 'Aceptar la versión vigente de aviso de privacidad y términos' })
  async accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ConsentAcceptBodySchema)) body: ConsentAcceptBody,
    @Req() request: FastifyRequest,
  ) {
    await this.consents.accept(user.id, user.personId, body.types, requestMeta(request));
    return { status: 'OK', consents: await this.consents.status(user.id, user.personId) };
  }
}

@ApiTags('public')
@Controller('public/data-requests')
export class PublicDataRequestsController {
  constructor(private readonly legal: LegalService) {}

  @Public()
  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Radicar una solicitud de hábeas data' })
  create(
    @Body(new ZodValidationPipe(DataRequestCreateBodySchema)) body: DataRequestCreateBody,
    @Req() request: FastifyRequest,
  ) {
    return this.legal.createDataRequest(body, request);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Consultar el estado de una solicitud por radicado' })
  get(@Param('id') id: string) {
    return this.legal.getDataRequest(id);
  }
}
