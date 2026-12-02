import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser, RequirePermissions, Roles } from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { StructureService } from './structure.service';
import {
  GroupCreateBodySchema,
  GroupListQuerySchema,
  GroupSchedulesBodySchema,
  GroupUpdateBodySchema,
  PeriodCreateBodySchema,
  PeriodStatusBodySchema,
  PeriodUpdateBodySchema,
  ProgramCreateBodySchema,
  ProgramUpdateBodySchema,
  type GroupCreateBody,
  type GroupListQuery,
  type GroupSchedulesBody,
  type GroupUpdateBody,
  type PeriodCreateBody,
  type PeriodStatusBody,
  type PeriodUpdateBody,
  type ProgramCreateBody,
  type ProgramUpdateBody,
} from './structure.schemas';

@ApiTags('admin-structure')
@Controller('admin')
@Roles('ADMIN')
export class StructureController {
  constructor(private readonly structure: StructureService) {}

  @Get('programs')
  @RequirePermissions('programs:manage')
  @ApiOperation({ summary: 'Listar programas formativos con su estructura' })
  programs() {
    return this.structure.listPrograms();
  }

  @Post('programs')
  @RequirePermissions('programs:manage')
  @ApiOperation({ summary: 'Crear un programa formativo' })
  createProgram(
    @Body(new ZodValidationPipe(ProgramCreateBodySchema)) body: ProgramCreateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.createProgram(body, user.id, request);
  }

  @Patch('programs/:id')
  @RequirePermissions('programs:manage')
  @ApiOperation({ summary: 'Actualizar un programa formativo' })
  updateProgram(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ProgramUpdateBodySchema)) body: ProgramUpdateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.updateProgram(id, body, user.id, request);
  }

  @Get('periods')
  @RequirePermissions('periods:manage')
  @ApiOperation({ summary: 'Listar periodos académicos' })
  periods() {
    return this.structure.listPeriods();
  }

  @Post('periods')
  @RequirePermissions('periods:manage')
  @ApiOperation({ summary: 'Crear un periodo académico' })
  createPeriod(
    @Body(new ZodValidationPipe(PeriodCreateBodySchema)) body: PeriodCreateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.createPeriod(body, user.id, request);
  }

  @Patch('periods/:id')
  @RequirePermissions('periods:manage')
  @ApiOperation({ summary: 'Actualizar un periodo académico' })
  updatePeriod(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(PeriodUpdateBodySchema)) body: PeriodUpdateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.updatePeriod(id, body, user.id, request);
  }

  @Post('periods/:id/status')
  @HttpCode(200)
  @RequirePermissions('periods:manage')
  @ApiOperation({ summary: 'Cambiar el estado de un periodo académico' })
  setPeriodStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(PeriodStatusBodySchema)) body: PeriodStatusBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.setPeriodStatus(id, body, user.id, request);
  }

  @Get('groups')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Listar grupos con horarios y ocupación' })
  groups(@Query(new ZodValidationPipe(GroupListQuerySchema)) query: GroupListQuery) {
    return this.structure.listGroups(query);
  }

  @Post('groups')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Crear un grupo con cupos y horarios' })
  createGroup(
    @Body(new ZodValidationPipe(GroupCreateBodySchema)) body: GroupCreateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.createGroup(body, user.id, request);
  }

  @Patch('groups/:id')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Actualizar cupos, estado, educador o horarios de un grupo' })
  updateGroup(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GroupUpdateBodySchema)) body: GroupUpdateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.updateGroup(id, body, user.id, request);
  }

  @Put('groups/:id/schedules')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Reemplazar los horarios de un grupo de forma atómica' })
  replaceSchedules(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GroupSchedulesBodySchema)) body: GroupSchedulesBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.structure.replaceSchedules(id, body.schedules, user.id, request);
  }

  @Get('educators')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Listar educadores disponibles para asignación' })
  educators() {
    return this.structure.listEducators();
  }

  @Get('catalog-options')
  @RequirePermissions('groups:manage')
  @ApiOperation({ summary: 'Opciones para crear grupos (programas, periodos y educadores)' })
  catalogOptions() {
    return this.structure.catalogOptions();
  }
}
