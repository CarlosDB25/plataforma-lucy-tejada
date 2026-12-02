import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { EducatorService } from './educator.service';
import {
  AttendanceSaveBodySchema,
  EvaluationCreateBodySchema,
  EvaluationPublishBodySchema,
  EvaluationUpdateBodySchema,
  SessionCreateBodySchema,
  type AttendanceSaveBody,
  type EvaluationCreateBody,
  type EvaluationPublishBody,
  type EvaluationUpdateBody,
  type SessionCreateBody,
} from './educator.schemas';

@ApiTags('educator')
@Controller('educator')
@Roles('EDUCATOR', 'ADMIN')
export class EducatorController {
  constructor(private readonly educator: EducatorService) {}

  @Get('groups')
  @ApiOperation({ summary: 'Grupos asignados al educador' })
  groups(@CurrentUser() user: AuthenticatedUser) {
    return this.educator.groups(user);
  }

  @Get('groups/:groupId')
  @ApiOperation({ summary: 'Detalle del grupo, estudiantes y evaluaciones' })
  group(@CurrentUser() user: AuthenticatedUser, @Param('groupId') groupId: string) {
    return this.educator.groupDetail(user, groupId);
  }

  @Post('groups/:groupId/sessions')
  @RequirePermissions('attendance:write')
  @ApiOperation({ summary: 'Crear o actualizar una sesión de clase' })
  createSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId') groupId: string,
    @Body(new ZodValidationPipe(SessionCreateBodySchema)) body: SessionCreateBody,
    @Req() request: FastifyRequest,
  ) {
    return this.educator.createSession(user, groupId, body, request);
  }

  @Get('sessions/:sessionId')
  @ApiOperation({ summary: 'Listado de estudiantes y asistencia de una sesión' })
  session(@CurrentUser() user: AuthenticatedUser, @Param('sessionId') sessionId: string) {
    return this.educator.sessionRoster(user, sessionId);
  }

  @Post('sessions/:sessionId/attendance')
  @HttpCode(200)
  @RequirePermissions('attendance:write')
  @ApiOperation({ summary: 'Registrar o corregir la asistencia de una sesión' })
  saveAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
    @Body(new ZodValidationPipe(AttendanceSaveBodySchema)) body: AttendanceSaveBody,
    @Req() request: FastifyRequest,
  ) {
    return this.educator.saveAttendance(user, sessionId, body, request);
  }

  @Get('groups/:groupId/attendance')
  @ApiOperation({ summary: 'Resumen de asistencia del grupo' })
  attendance(@CurrentUser() user: AuthenticatedUser, @Param('groupId') groupId: string) {
    return this.educator.attendanceSummary(user, groupId);
  }

  @Get('groups/:groupId/evaluations')
  @ApiOperation({ summary: 'Catálogo de evaluación y evaluaciones del grupo' })
  evaluations(@CurrentUser() user: AuthenticatedUser, @Param('groupId') groupId: string) {
    return this.educator.groupDetail(user, groupId);
  }

  @Post('evaluations')
  @RequirePermissions('evaluations:write')
  @ApiOperation({ summary: 'Crear una evaluación cualitativa en borrador' })
  createEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(EvaluationCreateBodySchema)) body: EvaluationCreateBody,
    @Req() request: FastifyRequest,
  ) {
    return this.educator.createEvaluation(user, body, request);
  }

  @Patch('evaluations/:id')
  @RequirePermissions('evaluations:write')
  @ApiOperation({ summary: 'Editar una evaluación (motivo obligatorio si está publicada)' })
  updateEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(EvaluationUpdateBodySchema)) body: EvaluationUpdateBody,
    @Req() request: FastifyRequest,
  ) {
    return this.educator.updateEvaluation(user, id, body, request);
  }

  @Post('evaluations/publish')
  @HttpCode(200)
  @RequirePermissions('evaluations:write')
  @ApiOperation({ summary: 'Publicar evaluaciones para el estudiante o acudiente' })
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(EvaluationPublishBodySchema)) body: EvaluationPublishBody,
    @Req() request: FastifyRequest,
  ) {
    return this.educator.publish(user, body.evaluationIds, request);
  }
}
