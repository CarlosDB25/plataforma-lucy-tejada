import { Injectable, NotFoundException } from '@nestjs/common';
import {
  GroupStatus as PrismaGroupStatus,
  PeriodStatus as PrismaPeriodStatus,
  Prisma,
} from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import {
  DomainError,
  findEducatorConflict,
  validateCapacityChange,
  validateGroupOpening,
  validatePeriodRange,
  validateSchedules,
  type GroupStatus,
  type PeriodStatus,
  type ScheduleSlot,
} from '@lucy/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { requestMeta } from '../../common/http/request-meta';
import type {
  GroupCreateBody,
  GroupListQuery,
  GroupUpdateBody,
  PeriodCreateBody,
  PeriodStatusBody,
  PeriodUpdateBody,
  ProgramCreateBody,
  ProgramUpdateBody,
  ScheduleSlotBody,
} from './structure.schemas';

type GroupWithRelations = Prisma.GroupGetPayload<{
  include: {
    program: true;
    period: true;
    educator: { include: { person: true } };
    schedules: true;
  };
}>;

function toTimeDate(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

function fromTimeDate(value: Date): string {
  return value.toISOString().slice(11, 16);
}

function dateOnlyToDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function displayName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

function toSlots(schedules: Array<{ dayOfWeek: number; startTime: Date; endTime: Date; room: string | null }>): ScheduleSlot[] {
  return schedules.map((schedule) => ({
    dayOfWeek: schedule.dayOfWeek,
    startTime: fromTimeDate(schedule.startTime),
    endTime: fromTimeDate(schedule.endTime),
    room: schedule.room,
  }));
}

@Injectable()
export class StructureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private mapGroup(group: GroupWithRelations) {
    return {
      id: group.id,
      programId: group.programId,
      periodId: group.periodId,
      code: group.code,
      name: group.name,
      classroom: group.classroom,
      maxCapacity: group.maxCapacity,
      occupiedCount: group.occupiedCount,
      availableSeats: Math.max(0, group.maxCapacity - group.occupiedCount),
      status: group.status,
      program: { id: group.program.id, code: group.program.code, name: group.program.name },
      period: { id: group.period.id, name: group.period.name, status: group.period.status },
      educator: group.educator
        ? {
            id: group.educator.id,
            displayName: displayName(group.educator.person),
            employeeCode: group.educator.employeeCode,
          }
        : null,
      schedules: group.schedules
        .slice()
        .sort(
          (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.getTime() - b.startTime.getTime(),
        )
        .map((schedule) => ({
          dayOfWeek: schedule.dayOfWeek,
          startTime: fromTimeDate(schedule.startTime),
          endTime: fromTimeDate(schedule.endTime),
          room: schedule.room,
        })),
    };
  }

  private mapPeriod(period: {
    id: string;
    name: string;
    startDate: Date;
    endDate: Date;
    enrollmentStartAt: Date;
    enrollmentEndAt: Date;
    status: PrismaPeriodStatus;
    _count?: { groups: number };
  }) {
    return {
      id: period.id,
      name: period.name,
      startDate: dateOnly(period.startDate),
      endDate: dateOnly(period.endDate),
      enrollmentStartAt: period.enrollmentStartAt.toISOString(),
      enrollmentEndAt: period.enrollmentEndAt.toISOString(),
      status: period.status,
      groupCount: period._count?.groups ?? 0,
    };
  }

  private rethrow(error: unknown, scope: 'program' | 'period' | 'group'): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      const target = Array.isArray(error.meta?.target)
        ? (error.meta?.target as string[]).join(',')
        : String(error.meta?.target ?? '');

      if (error.code === 'P2002') {
        if (scope === 'program') {
          throw new DomainError('PROGRAM_CODE_TAKEN', 'Ya existe un programa con ese código.');
        }
        if (scope === 'period') {
          throw new DomainError('PERIOD_NAME_TAKEN', 'Ya existe un periodo con ese nombre.');
        }
        throw new DomainError('GROUP_CODE_TAKEN', 'Ya existe un grupo con ese código en el programa y periodo.');
      }

      if (error.code === 'P2004') {
        const message = error.message ?? '';
        if (message.includes('groups_capacity_check')) {
          throw new DomainError(
            'CAPACITY_BELOW_OCCUPANCY',
            'No se puede reducir el cupo por debajo de los estudiantes matriculados.',
          );
        }
        if (message.includes('periods_date_order_check')) {
          throw new DomainError(
            'INVALID_PERIOD_RANGE',
            'Las fechas del periodo no son válidas.',
          );
        }
        if (message.includes('group_schedules_day_check')) {
          throw new DomainError(
            'INVALID_SCHEDULE',
            'El horario del grupo no es válido.',
          );
        }
      }
    }

    throw error;
  }

  private fail(error: DomainError): never {
    throw error;
  }

  // ---------------------------------------------------------------- Programas

  async listPrograms() {
    const programs = await this.prisma.program.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { groups: true, enrollments: true } } },
    });
    return programs.map((program) => ({
      id: program.id,
      code: program.code,
      name: program.name,
      description: program.description,
      active: program.active,
      groupCount: program._count.groups,
      enrollmentCount: program._count.enrollments,
    }));
  }

  async createProgram(
    body: ProgramCreateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const meta = requestMeta(request);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const program = await tx.program.create({
          data: {
            code: body.code.trim().toUpperCase(),
            name: body.name.trim(),
            description: body.description?.trim() || null,
            active: body.active ?? true,
          },
        });
        await this.audit.record(
          {
            eventType: 'structure.program_created',
            actorUserId,
            action: 'CREATE',
            entityType: 'Program',
            entityId: program.id,
            after: { code: program.code, name: program.name, active: program.active },
            ...meta,
          },
          tx,
        );
        return program;
      });
    } catch (error) {
      this.rethrow(error, 'program');
    }
  }

  async updateProgram(
    id: string,
    body: ProgramUpdateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const meta = requestMeta(request);
    const current = await this.prisma.program.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El programa no existe.' });
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.program.update({
          where: { id },
          data: {
            ...(body.name !== undefined ? { name: body.name.trim() } : {}),
            ...(body.description !== undefined
              ? { description: body.description?.trim() || null }
              : {}),
            ...(body.active !== undefined ? { active: body.active } : {}),
          },
        });
        await this.audit.record(
          {
            eventType: 'structure.program_updated',
            actorUserId,
            action: 'UPDATE',
            entityType: 'Program',
            entityId: id,
            before: { name: current.name, description: current.description, active: current.active },
            after: {
              name: updated.name,
              description: updated.description,
              active: updated.active,
            },
            ...meta,
          },
          tx,
        );
        return updated;
      });
    } catch (error) {
      this.rethrow(error, 'program');
    }
  }

  // ----------------------------------------------------------------- Periodos

  async listPeriods() {
    const periods = await this.prisma.period.findMany({
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { groups: true } } },
    });
    return periods.map((period) => this.mapPeriod(period));
  }

  async createPeriod(
    body: PeriodCreateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const validation = validatePeriodRange(body);
    if (!validation.ok) this.fail(validation.error);

    const meta = requestMeta(request);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const period = await tx.period.create({
          data: {
            name: body.name.trim(),
            startDate: dateOnlyToDate(body.startDate),
            endDate: dateOnlyToDate(body.endDate),
            enrollmentStartAt: new Date(body.enrollmentStartAt),
            enrollmentEndAt: new Date(body.enrollmentEndAt),
          },
          include: { _count: { select: { groups: true } } },
        });
        await this.audit.record(
          {
            eventType: 'structure.period_created',
            actorUserId,
            action: 'CREATE',
            entityType: 'Period',
            entityId: period.id,
            after: {
              name: period.name,
              startDate: body.startDate,
              endDate: body.endDate,
              status: period.status,
            },
            ...meta,
          },
          tx,
        );
        return this.mapPeriod(period);
      });
    } catch (error) {
      this.rethrow(error, 'period');
    }
  }

  async updatePeriod(
    id: string,
    body: PeriodUpdateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const current = await this.prisma.period.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El periodo no existe.' });
    }

    const next = {
      startDate: body.startDate ?? dateOnly(current.startDate),
      endDate: body.endDate ?? dateOnly(current.endDate),
      enrollmentStartAt: body.enrollmentStartAt ?? current.enrollmentStartAt.toISOString(),
      enrollmentEndAt: body.enrollmentEndAt ?? current.enrollmentEndAt.toISOString(),
    };
    const validation = validatePeriodRange(next);
    if (!validation.ok) this.fail(validation.error);

    const meta = requestMeta(request);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.period.update({
          where: { id },
          data: {
            ...(body.name !== undefined ? { name: body.name.trim() } : {}),
            ...(body.startDate !== undefined
              ? { startDate: dateOnlyToDate(body.startDate) }
              : {}),
            ...(body.endDate !== undefined ? { endDate: dateOnlyToDate(body.endDate) } : {}),
            ...(body.enrollmentStartAt !== undefined
              ? { enrollmentStartAt: new Date(body.enrollmentStartAt) }
              : {}),
            ...(body.enrollmentEndAt !== undefined
              ? { enrollmentEndAt: new Date(body.enrollmentEndAt) }
              : {}),
            ...(body.status !== undefined
              ? { status: body.status as PrismaPeriodStatus }
              : {}),
          },
          include: { _count: { select: { groups: true } } },
        });
        await this.audit.record(
          {
            eventType: 'structure.period_updated',
            actorUserId,
            action: 'UPDATE',
            entityType: 'Period',
            entityId: id,
            before: {
              name: current.name,
              startDate: dateOnly(current.startDate),
              endDate: dateOnly(current.endDate),
              status: current.status,
            },
            after: { name: updated.name, startDate: next.startDate, endDate: next.endDate, status: updated.status },
            ...meta,
          },
          tx,
        );
        return this.mapPeriod(updated);
      });
    } catch (error) {
      this.rethrow(error, 'period');
    }
  }

  async setPeriodStatus(
    id: string,
    body: PeriodStatusBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const current = await this.prisma.period.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El periodo no existe.' });
    }

    const meta = requestMeta(request);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.period.update({
        where: { id },
        data: { status: body.status as PrismaPeriodStatus },
        include: { _count: { select: { groups: true } } },
      });
      await this.audit.record(
        {
          eventType: 'structure.period_status_changed',
          actorUserId,
          action: 'UPDATE',
          entityType: 'Period',
          entityId: id,
          before: { status: current.status },
          after: { status: updated.status },
          ...meta,
        },
        tx,
      );
      return this.mapPeriod(updated);
    });
  }

  // ------------------------------------------------------------------- Grupos

  async listGroups(query: GroupListQuery) {
    const groups = await this.prisma.group.findMany({
      where: {
        ...(query.programId ? { programId: query.programId } : {}),
        ...(query.periodId ? { periodId: query.periodId } : {}),
      },
      include: {
        program: true,
        period: true,
        educator: { include: { person: true } },
        schedules: true,
      },
      orderBy: [{ period: { startDate: 'desc' } }, { code: 'asc' }],
    });
    return groups.map((group) => this.mapGroup(group));
  }

  private async educatorSnapshots(
    tx: Prisma.TransactionClient,
    educatorId: string,
    excludeGroupId?: string,
  ) {
    const groups = await tx.group.findMany({
      where: {
        educatorId,
        // Los grupos cerrados o de periodos finalizados ya no ocupan la agenda.
        status: { notIn: ['CLOSED', 'CANCELLED'] as PrismaGroupStatus[] },
        period: {
          status: { notIn: ['FINISHED', 'ARCHIVED'] as PrismaPeriodStatus[] },
        },
        ...(excludeGroupId ? { id: { not: excludeGroupId } } : {}),
      },
      include: { schedules: true },
    });
    return groups.map((group) => ({
      groupId: group.id,
      educatorId: group.educatorId,
      status: group.status as GroupStatus,
      slots: toSlots(group.schedules),
    }));
  }

  private assertSchedules(slots: ScheduleSlotBody[]): ScheduleSlot[] {
    const validation = validateSchedules(slots);
    if (!validation.ok) this.fail(validation.error);
    return validation.value;
  }

  async createGroup(body: GroupCreateBody, actorUserId: string, request: FastifyRequest) {
    const [program, period, educator] = await Promise.all([
      this.prisma.program.findUnique({ where: { id: body.programId } }),
      this.prisma.period.findUnique({ where: { id: body.periodId } }),
      body.educatorId
        ? this.prisma.educator.findUnique({ where: { id: body.educatorId } })
        : Promise.resolve(null),
    ]);

    if (!program) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El programa no existe.' });
    }
    if (!period) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El periodo no existe.' });
    }
    if (body.educatorId && !educator) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El educador no existe.' });
    }

    const capacity = validateCapacityChange({
      maxCapacity: 0,
      occupiedCount: 0,
      nextMaxCapacity: body.maxCapacity,
    });
    if (!capacity.ok) this.fail(capacity.error);

    const status = (body.status ?? 'DRAFT') as GroupStatus;
    const opening = validateGroupOpening({
      groupStatus: status,
      periodStatus: period.status as PeriodStatus,
    });
    if (!opening.ok) this.fail(opening.error);

    const slots = this.assertSchedules(body.schedules ?? []);
    const meta = requestMeta(request);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (body.educatorId && slots.length > 0) {
          const conflict = findEducatorConflict({
            educatorId: body.educatorId,
            slots,
            groups: await this.educatorSnapshots(tx, body.educatorId),
          });
          if (!conflict.ok) this.fail(conflict.error);
        }

        const group = await tx.group.create({
          data: {
            programId: body.programId,
            periodId: body.periodId,
            code: body.code.trim(),
            name: body.name?.trim() || null,
            classroom: body.classroom?.trim() || null,
            educatorId: body.educatorId ?? null,
            maxCapacity: body.maxCapacity,
            status: status as PrismaGroupStatus,
            schedules: {
              create: slots.map((slot) => ({
                dayOfWeek: slot.dayOfWeek,
                startTime: toTimeDate(slot.startTime),
                endTime: toTimeDate(slot.endTime),
                room: slot.room?.trim() || null,
              })),
            },
          },
          include: {
            program: true,
            period: true,
            educator: { include: { person: true } },
            schedules: true,
          },
        });

        await this.audit.record(
          {
            eventType: 'structure.group_created',
            actorUserId,
            action: 'CREATE',
            entityType: 'Group',
            entityId: group.id,
            after: {
              code: group.code,
              programId: group.programId,
              periodId: group.periodId,
              maxCapacity: group.maxCapacity,
              status: group.status,
              educatorId: group.educatorId,
              schedules: slots,
            },
            ...meta,
          },
          tx,
        );

        return this.mapGroup(group);
      });
    } catch (error) {
      this.rethrow(error, 'group');
    }
  }

  async updateGroup(
    id: string,
    body: GroupUpdateBody,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const current = await this.prisma.group.findUnique({
      where: { id },
      include: { period: true, schedules: true },
    });
    if (!current) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El grupo no existe.' });
    }

    const nextCapacity = body.maxCapacity ?? current.maxCapacity;
    const capacity = validateCapacityChange({
      maxCapacity: current.maxCapacity,
      occupiedCount: current.occupiedCount,
      nextMaxCapacity: nextCapacity,
    });
    if (!capacity.ok) this.fail(capacity.error);

    const nextStatus = (body.status ?? current.status) as GroupStatus;
    if (nextStatus !== current.status) {
      const opening = validateGroupOpening({
        groupStatus: nextStatus,
        periodStatus: current.period.status as PeriodStatus,
      });
      if (!opening.ok) this.fail(opening.error);
    }

    const slots = body.schedules !== undefined ? this.assertSchedules(body.schedules) : null;
    const nextSlots = slots ?? toSlots(current.schedules);
    const nextEducatorId =
      body.educatorId !== undefined ? body.educatorId : current.educatorId;

    if (body.educatorId) {
      const educator = await this.prisma.educator.findUnique({ where: { id: body.educatorId } });
      if (!educator) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'El educador no existe.' });
      }
    }

    const meta = requestMeta(request);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (nextEducatorId && nextSlots.length > 0) {
          const conflict = findEducatorConflict({
            educatorId: nextEducatorId,
            slots: nextSlots,
            groups: await this.educatorSnapshots(tx, nextEducatorId, id),
            excludeGroupId: id,
          });
          if (!conflict.ok) this.fail(conflict.error);
        }

        const updated = await tx.group.update({
          where: { id },
          data: {
            ...(body.code !== undefined ? { code: body.code.trim() } : {}),
            ...(body.name !== undefined ? { name: body.name?.trim() || null } : {}),
            ...(body.classroom !== undefined
              ? { classroom: body.classroom?.trim() || null }
              : {}),
            ...(body.educatorId !== undefined ? { educatorId: body.educatorId } : {}),
            ...(body.maxCapacity !== undefined ? { maxCapacity: body.maxCapacity } : {}),
            ...(body.status !== undefined ? { status: body.status as PrismaGroupStatus } : {}),
            ...(slots
              ? {
                  schedules: {
                    deleteMany: {},
                    create: slots.map((slot) => ({
                      dayOfWeek: slot.dayOfWeek,
                      startTime: toTimeDate(slot.startTime),
                      endTime: toTimeDate(slot.endTime),
                      room: slot.room?.trim() || null,
                    })),
                  },
                }
              : {}),
          },
          include: {
            program: true,
            period: true,
            educator: { include: { person: true } },
            schedules: true,
          },
        });

        await this.audit.record(
          {
            eventType: 'structure.group_updated',
            actorUserId,
            action: 'UPDATE',
            entityType: 'Group',
            entityId: id,
            before: {
              code: current.code,
              name: current.name,
              classroom: current.classroom,
              educatorId: current.educatorId,
              maxCapacity: current.maxCapacity,
              status: current.status,
              schedules: toSlots(current.schedules),
            },
            after: {
              code: updated.code,
              name: updated.name,
              classroom: updated.classroom,
              educatorId: updated.educatorId,
              maxCapacity: updated.maxCapacity,
              status: updated.status,
              schedules: toSlots(updated.schedules),
            },
            ...meta,
          },
          tx,
        );

        return this.mapGroup(updated);
      });
    } catch (error) {
      this.rethrow(error, 'group');
    }
  }

  async replaceSchedules(
    id: string,
    slots: ScheduleSlotBody[],
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const current = await this.prisma.group.findUnique({
      where: { id },
      include: { schedules: true },
    });
    if (!current) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El grupo no existe.' });
    }

    const validated = this.assertSchedules(slots);
    const meta = requestMeta(request);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (current.educatorId && validated.length > 0) {
          const conflict = findEducatorConflict({
            educatorId: current.educatorId,
            slots: validated,
            groups: await this.educatorSnapshots(tx, current.educatorId, id),
            excludeGroupId: id,
          });
          if (!conflict.ok) this.fail(conflict.error);
        }

        const before = toSlots(current.schedules);
        await tx.groupSchedule.deleteMany({ where: { groupId: id } });
        if (validated.length > 0) {
          await tx.groupSchedule.createMany({
            data: validated.map((slot) => ({
              groupId: id,
              dayOfWeek: slot.dayOfWeek,
              startTime: toTimeDate(slot.startTime),
              endTime: toTimeDate(slot.endTime),
              room: slot.room?.trim() || null,
            })),
          });
        }

        await this.audit.record(
          {
            eventType: 'structure.schedules_replaced',
            actorUserId,
            action: 'UPDATE',
            entityType: 'Group',
            entityId: id,
            before: { schedules: before },
            after: { schedules: validated },
            ...meta,
          },
          tx,
        );

        const updated = await tx.group.findUnique({
          where: { id },
          include: {
            program: true,
            period: true,
            educator: { include: { person: true } },
            schedules: true,
          },
        });
        if (!updated) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'El grupo no existe.' });
        }
        return this.mapGroup(updated);
      });
    } catch (error) {
      this.rethrow(error, 'group');
    }
  }

  // --------------------------------------------------------------- Consultas

  async listEducators() {
    const educators = await this.prisma.educator.findMany({
      include: { person: true },
      orderBy: { person: { firstName: 'asc' } },
    });
    return educators.map((educator) => ({
      id: educator.id,
      displayName: displayName(educator.person),
      employeeCode: educator.employeeCode,
      email: educator.person.email,
      status: educator.status,
    }));
  }

  async catalogOptions() {
    const [programs, periods, educators] = await Promise.all([
      this.prisma.program.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.period.findMany({ orderBy: { startDate: 'desc' } }),
      this.listEducators(),
    ]);
    return {
      programs: programs.map((program) => ({
        id: program.id,
        code: program.code,
        name: program.name,
        active: program.active,
      })),
      periods: periods.map((period) => ({
        id: period.id,
        name: period.name,
        status: period.status,
      })),
      educators,
    };
  }
}
