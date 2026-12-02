import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, RoleCode } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { summarizeAttendance } from '@lucy/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toCsv, type CsvColumn } from '../../common/csv';
import { AuditService } from '../audit/audit.service';
import { encryptSecret } from '../../common/security/encryption';
import { hashPassword } from '../../common/security/password';
import { generateOpaqueToken } from '../../common/security/tokens';
import { requestMeta } from '../../common/http/request-meta';
import { LegalService } from '../legal/legal.service';
import type {
  AdminUserCreateBody,
  AdminUserUpdateBody,
  AuditQueryBody,
  DataRequestUpdateBody,
} from './admin.schemas';

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function displayName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

type ReportClient = Pick<PrismaService, 'group'>;

interface OccupancyReportRow {
  groupId: string;
  groupCode: string;
  programName: string;
  periodName: string;
  maxCapacity: number;
  occupiedCount: number;
  availableSeats: number;
  occupancyRate: number;
  status: string;
}

interface AttendanceReportRow {
  groupId: string;
  groupCode: string;
  programName: string;
  sessionCount: number;
  totalRecords: number;
  present: number;
  absent: number;
  attendanceRate: number | null;
}

const OCCUPANCY_CSV_COLUMNS: ReadonlyArray<CsvColumn<OccupancyReportRow>> = [
  { header: 'Programa', value: (row) => row.programName },
  { header: 'Grupo', value: (row) => row.groupCode },
  { header: 'Periodo', value: (row) => row.periodName },
  { header: 'Cupo máximo', value: (row) => row.maxCapacity },
  { header: 'Ocupados', value: (row) => row.occupiedCount },
  { header: 'Disponibles', value: (row) => row.availableSeats },
  { header: 'Ocupación (%)', value: (row) => row.occupancyRate },
  { header: 'Estado', value: (row) => row.status },
];

const ATTENDANCE_CSV_COLUMNS: ReadonlyArray<CsvColumn<AttendanceReportRow>> = [
  { header: 'Programa', value: (row) => row.programName },
  { header: 'Grupo', value: (row) => row.groupCode },
  { header: 'Sesiones', value: (row) => row.sessionCount },
  { header: 'Registros', value: (row) => row.totalRecords },
  { header: 'Presentes', value: (row) => row.present },
  { header: 'Ausentes', value: (row) => row.absent },
  { header: 'Tasa de asistencia (%)', value: (row) => row.attendanceRate },
];

function reportDate(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly legal: LegalService,
    private readonly config: ConfigService,
  ) {}

  private mapUser(user: {
    id: string;
    email: string;
    status: string;
    mustChangePassword: boolean;
    createdAt: Date;
    person: { firstName: string; lastName: string; documentNumber: string };
    roles: Array<{ role: { code: RoleCode } }>;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: displayName(user.person),
      documentNumber: user.person.documentNumber,
      status: user.status,
      roles: user.roles.map((role) => role.role.code),
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async listUsers() {
    const users = await this.prisma.user.findMany({
      include: {
        person: true,
        roles: { include: { role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return users.map((user) => this.mapUser(user));
  }

  async createUser(
    body: AdminUserCreateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const temporaryPassword = `Lucy${new Date().getFullYear()}!${generateOpaqueToken().slice(0, 8)}`;
    const passwordHash = await hashPassword(temporaryPassword);
    const meta = requestMeta(request);

    return this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email: body.email.trim().toLowerCase() },
      });
      if (existingUser) {
        throw new ConflictException({
          code: 'CONFLICT',
          message: 'Ya existe un usuario con ese correo electrónico.',
        });
      }

      const person = await tx.person.upsert({
        where: { documentNumber: body.documentNumber },
        update: {
          firstName: body.firstName,
          lastName: body.lastName,
          birthDate: parseDateOnly(body.birthDate),
          gender: body.gender,
          email: body.email.trim().toLowerCase(),
          phone: body.phone,
          address: body.address,
          neighborhood: body.neighborhood,
        },
        create: {
          documentType: body.documentType,
          documentNumber: body.documentNumber,
          firstName: body.firstName,
          lastName: body.lastName,
          birthDate: parseDateOnly(body.birthDate),
          gender: body.gender,
          email: body.email.trim().toLowerCase(),
          phone: body.phone,
          address: body.address,
          neighborhood: body.neighborhood,
        },
      });

      const user = await tx.user.create({
        data: {
          personId: person.id,
          email: body.email.trim().toLowerCase(),
          passwordHash,
          mustChangePassword: true,
        },
      });

      for (const roleCode of body.roles) {
        const role = await tx.role.findUnique({ where: { code: roleCode } });
        if (!role) {
          throw new BadRequestException({
            code: 'VALIDATION_ERROR',
            message: `El rol ${roleCode} no está configurado.`,
          });
        }
        await tx.userRole.create({ data: { userId: user.id, roleId: role.id } });
      }

      const encryptionKey = this.config.get<string>('APP_ENCRYPTION_KEY', '');
      await tx.outboxEvent.create({
        data: {
          eventType: 'user.credentials',
          aggregateType: 'User',
          aggregateId: user.id,
          payload: {
            email: user.email,
            displayName: displayName(person),
          } as Prisma.InputJsonValue,
          secretCiphertext: encryptionKey
            ? encryptSecret(temporaryPassword, encryptionKey)
            : null,
        },
      });

      await this.audit.record(
        {
          eventType: 'admin.user_created',
          actorUserId,
          action: 'CREATE',
          entityType: 'User',
          entityId: user.id,
          metadata: { roles: body.roles },
          ...meta,
        },
        tx,
      );

      const created = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { person: true, roles: { include: { role: true } } },
      });
      return this.mapUser(created);
    });
  }

  async updateUser(
    id: string,
    body: AdminUserUpdateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El usuario no existe.' });
    }

    const meta = requestMeta(request);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(body.status ? { status: body.status } : {}),
          ...(body.status === 'ACTIVE' ? { failedLoginAttempts: 0, lockedUntil: null } : {}),
        },
      });

      if (body.roles) {
        await tx.userRole.deleteMany({ where: { userId: id } });
        for (const roleCode of body.roles) {
          const role = await tx.role.findUnique({ where: { code: roleCode } });
          if (!role) {
            throw new BadRequestException({
              code: 'VALIDATION_ERROR',
              message: `El rol ${roleCode} no está configurado.`,
            });
          }
          await tx.userRole.create({ data: { userId: id, roleId: role.id } });
        }
      }

      await this.audit.record(
        {
          eventType: 'admin.user_updated',
          actorUserId,
          action: 'UPDATE',
          entityType: 'User',
          entityId: id,
          before: {
            status: existing.status,
            roles: existing.roles.map((role) => role.role.code),
          },
          after: { status: body.status ?? existing.status, roles: body.roles },
          ...meta,
        },
        tx,
      );

      return tx.user.findUniqueOrThrow({
        where: { id },
        include: { person: true, roles: { include: { role: true } } },
      });
    });

    return this.mapUser(updated);
  }

  async auditLog(query: AuditQueryBody) {
    const where = {
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
      ...(query.eventType ? { eventType: { contains: query.eventType } } : {}),
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        id: item.id,
        eventType: item.eventType,
        actorUserId: item.actorUserId,
        actorRole: item.actorRole,
        action: item.action,
        entityType: item.entityType,
        entityId: item.entityId,
        result: item.result,
        metadata: item.metadata,
        createdAt: item.createdAt.toISOString(),
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  private async occupancyRows(client: ReportClient): Promise<OccupancyReportRow[]> {
    const groups = await client.group.findMany({
      include: { program: true, period: true },
      orderBy: [{ program: { name: 'asc' } }, { code: 'asc' }],
    });

    return groups.map((group) => ({
      groupId: group.id,
      groupCode: group.code,
      programName: group.program.name,
      periodName: group.period.name,
      maxCapacity: group.maxCapacity,
      occupiedCount: group.occupiedCount,
      availableSeats: Math.max(0, group.maxCapacity - group.occupiedCount),
      occupancyRate:
        group.maxCapacity === 0
          ? 0
          : Math.round((group.occupiedCount / group.maxCapacity) * 10000) / 100,
      status: group.status,
    }));
  }

  private async attendanceRows(client: ReportClient): Promise<AttendanceReportRow[]> {
    const groups = await client.group.findMany({
      include: {
        program: true,
        attendanceRecords: true,
        _count: { select: { sessions: true } },
      },
      orderBy: [{ program: { name: 'asc' } }, { code: 'asc' }],
    });

    return groups.map((group) => {
      const summary = summarizeAttendance(group.attendanceRecords);
      return {
        groupId: group.id,
        groupCode: group.code,
        programName: group.program.name,
        sessionCount: group._count.sessions,
        ...summary,
      };
    });
  }

  async occupancyReport() {
    return this.occupancyRows(this.prisma);
  }

  async attendanceReport() {
    return this.attendanceRows(this.prisma);
  }

  async exportOccupancyCsv(actorUserId: string, request: FastifyRequest) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.occupancyRows(tx);
      const csv = toCsv(rows, OCCUPANCY_CSV_COLUMNS);
      await this.audit.record(
        {
          eventType: 'report.exported',
          actorUserId,
          action: 'EXPORT',
          entityType: 'Report',
          metadata: { report: 'occupancy', format: 'csv', rowCount: rows.length },
          ...requestMeta(request),
        },
        tx,
      );
      return {
        csv,
        filename: `ocupacion-${reportDate()}.csv`,
        rowCount: rows.length,
      };
    });
  }

  async exportAttendanceCsv(actorUserId: string, request: FastifyRequest) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.attendanceRows(tx);
      const csv = toCsv(rows, ATTENDANCE_CSV_COLUMNS);
      await this.audit.record(
        {
          eventType: 'report.exported',
          actorUserId,
          action: 'EXPORT',
          entityType: 'Report',
          metadata: { report: 'attendance', format: 'csv', rowCount: rows.length },
          ...requestMeta(request),
        },
        tx,
      );
      return {
        csv,
        filename: `asistencia-${reportDate()}.csv`,
        rowCount: rows.length,
      };
    });
  }

  async listOutbox() {
    const events = await this.prisma.outboxEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        notifications: {
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
      },
    });

    return events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      status: event.status,
      attempts: event.attempts,
      maxAttempts: event.maxAttempts,
      lastError: event.lastError,
      createdAt: event.createdAt.toISOString(),
      processedAt: event.processedAt?.toISOString() ?? null,
      notifications: event.notifications.map((notification) => ({
        id: notification.id,
        recipientEmail: notification.recipientEmail,
        templateCode: notification.templateCode,
        status: notification.status,
        error: notification.error,
        sentAt: notification.sentAt?.toISOString() ?? null,
        createdAt: notification.createdAt.toISOString(),
      })),
    }));
  }

  async retryOutbox(id: string, actorUserId: string, request: FastifyRequest) {
    const event = await this.prisma.outboxEvent.findUnique({ where: { id } });
    if (!event) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'El evento de outbox no existe.',
      });
    }

    const updated = await this.prisma.outboxEvent.update({
      where: { id },
      data: {
        status: 'PENDING',
        attempts: 0,
        nextAttemptAt: new Date(),
        lastError: null,
        processedAt: null,
      },
    });

    await this.audit.record({
      eventType: 'admin.outbox_retried',
      actorUserId,
      action: 'RETRY',
      entityType: 'OutboxEvent',
      entityId: id,
      before: { status: event.status, attempts: event.attempts },
      after: { status: updated.status, attempts: updated.attempts },
      ...requestMeta(request),
    });

    return {
      id: updated.id,
      status: updated.status,
      attempts: updated.attempts,
      nextAttemptAt: updated.nextAttemptAt.toISOString(),
    };
  }

  listDataRequests() {
    return this.legal.listDataRequests();
  }

  updateDataRequest(
    id: string,
    body: DataRequestUpdateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    return this.legal.updateDataRequest(id, body, actorUserId, request);
  }
}
