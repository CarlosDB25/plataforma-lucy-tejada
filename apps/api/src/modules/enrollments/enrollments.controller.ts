import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser, Public, RequirePermissions, Roles } from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { EnrollmentsService } from './enrollments.service';
import {
  EnrollmentCreateBodySchema,
  EnrollmentQuerySchema,
  WithdrawBodySchema,
  type EnrollmentCreateBody,
  type EnrollmentQuery,
  type WithdrawBody,
} from './enrollments.schemas';

@ApiTags('public')
@Controller('public/enrollments')
export class PublicEnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Public()
  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: 'Radicar una inscripción y reservar cupo' })
  create(
    @Body(new ZodValidationPipe(EnrollmentCreateBodySchema)) body: EnrollmentCreateBody,
    @Req() request: FastifyRequest,
  ) {
    return this.enrollments.createPublic(body, request);
  }
}

@ApiTags('enrollments')
@Controller('enrollments')
@Roles('ADMIN')
@RequirePermissions('enrollments:manage')
export class EnrollmentsController {
  constructor(private readonly enrollments: EnrollmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Consultar matrículas con filtros' })
  list(@Query(new ZodValidationPipe(EnrollmentQuerySchema)) query: EnrollmentQuery) {
    return this.enrollments.list(query);
  }

  @Post(':id/withdraw')
  @HttpCode(200)
  @ApiOperation({ summary: 'Retirar una matrícula y liberar el cupo' })
  withdraw(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(WithdrawBodySchema)) body: WithdrawBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.enrollments.withdraw(id, body.reason, user.id, request);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirmar una matrícula preinscrita' })
  confirm(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.enrollments.confirm(id, user.id, request);
  }
}
