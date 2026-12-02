import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { AdminService } from './admin.service';
import {
  AdminUserCreateBodySchema,
  AdminUserUpdateBodySchema,
  AuditQueryBodySchema,
  DataRequestUpdateBodySchema,
  type AdminUserCreateBody,
  type AdminUserUpdateBody,
  type AuditQueryBody,
  type DataRequestUpdateBody,
} from './admin.schemas';

@ApiTags('admin')
@Controller('admin')
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  @RequirePermissions('users:manage')
  @ApiOperation({ summary: 'Listar usuarios y roles' })
  users() {
    return this.admin.listUsers();
  }

  @Post('users')
  @RequirePermissions('users:manage')
  @ApiOperation({ summary: 'Crear un usuario con contraseña temporal' })
  createUser(
    @Body(new ZodValidationPipe(AdminUserCreateBodySchema)) body: AdminUserCreateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.admin.createUser(body, user.id, request);
  }

  @Patch('users/:id')
  @RequirePermissions('users:manage')
  @ApiOperation({ summary: 'Actualizar estado o roles de un usuario' })
  updateUser(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(AdminUserUpdateBodySchema)) body: AdminUserUpdateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.admin.updateUser(id, body, user.id, request);
  }

  @Get('audit')
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: 'Consultar auditoría con filtros y paginación' })
  audit(@Query(new ZodValidationPipe(AuditQueryBodySchema)) query: AuditQueryBody) {
    return this.admin.auditLog(query);
  }

  @Get('reports/occupancy')
  @RequirePermissions('reports:read')
  @ApiOperation({ summary: 'Reporte de cupos y ocupación por grupo' })
  occupancy() {
    return this.admin.occupancyReport();
  }

  @Get('reports/attendance')
  @RequirePermissions('reports:read')
  @ApiOperation({ summary: 'Reporte agregado de asistencia por grupo' })
  attendance() {
    return this.admin.attendanceReport();
  }

  @Get('reports/occupancy/export')
  @RequirePermissions('reports:read')
  @ApiOperation({ summary: 'Exportar cupos y ocupación por grupo en CSV' })
  async occupancyExport(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.admin.exportOccupancyCsv(user.id, request);
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${file.filename}"`)
      .header('cache-control', 'no-store')
      .send(file.csv);
  }

  @Get('reports/attendance/export')
  @RequirePermissions('reports:read')
  @ApiOperation({ summary: 'Exportar el reporte de asistencia por grupo en CSV' })
  async attendanceExport(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.admin.exportAttendanceCsv(user.id, request);
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${file.filename}"`)
      .header('cache-control', 'no-store')
      .send(file.csv);
  }

  @Get('outbox')
  @RequirePermissions('notifications:manage')
  @ApiOperation({ summary: 'Listar eventos de outbox y sus envíos' })
  outbox() {
    return this.admin.listOutbox();
  }

  @Post('outbox/:id/retry')
  @HttpCode(200)
  @RequirePermissions('notifications:manage')
  @ApiOperation({ summary: 'Reintentar un evento de outbox' })
  retry(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.admin.retryOutbox(id, user.id, request);
  }

  @Get('data-requests')
  @RequirePermissions('data_requests:manage')
  @ApiOperation({ summary: 'Listar solicitudes de hábeas data' })
  dataRequests() {
    return this.admin.listDataRequests();
  }

  @Patch('data-requests/:id')
  @RequirePermissions('data_requests:manage')
  @ApiOperation({ summary: 'Actualizar el estado de una solicitud de hábeas data' })
  updateDataRequest(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(DataRequestUpdateBodySchema)) body: DataRequestUpdateBody,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
  ) {
    return this.admin.updateDataRequest(id, body, user.id, request);
  }
}
