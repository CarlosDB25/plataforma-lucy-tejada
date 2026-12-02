import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttendanceStatus as PrismaAttendanceStatus,
  type Educator,
} from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import {
  evaluateAttendanceBatch,
  publishEvaluation,
  summarizeAttendance,
  updateEvaluation,
  validateEvaluation,
  type AttendanceRecordSnapshot,
  type AttendanceStatus,
  type ClassSessionStatus,
  type EvaluationSnapshot,
} from '@lucy/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { requestMeta } from '../../common/http/request-meta';
import type { AuthenticatedUser } from '../identity/auth.types';
import type {
  AttendanceSaveBody,
  EvaluationCreateBody,
  EvaluationUpdateBody,
  SessionCreateBody,
} from './educator.schemas';

function timeOnly(value: Date): string {
  return value.toISOString().slice(11, 16);
}

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function parseTime(value: string): Date {
  return new Date(`1970-01-01T${value.slice(0, 8)}${value.length === 5 ? ':00' : ''}.000Z`);
}

function scaleLevelSnapshot(level: {
  id: string;
  scaleId: string;
  code: string;
  label: string;
  order: number;
  numericValue: unknown;
  active: boolean;
}) {
  return {
    id: level.id,
    scaleId: level.scaleId,
    code: level.code,
    label: level.label,
    order: level.order,
    numericValue:
      level.numericValue === null || level.numericValue === undefined
        ? null
        : Number(level.numericValue),
    active: level.active,
  };
}

function isP2002(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

@Injectable()
export class EducatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async resolveEducator(user: AuthenticatedUser): Promise<Educator | null> {
    return this.prisma.educator.findUnique({ where: { personId: user.personId } });
  }

  private async assertGroup(user: AuthenticatedUser, groupId: string) {
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: { educator: true, program: true, period: true },
    });
    if (!group) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'El grupo no existe.' });
    }
    if (!user.roles.includes('ADMIN')) {
      const educator = await this.resolveEducator(user);
      if (!educator || group.educatorId !== educator.id) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'No tienes acceso a este grupo.',
        });
      }
    }
    return group;
  }

  async groups(user: AuthenticatedUser) {
    const educator = await this.resolveEducator(user);
    const groups = await this.prisma.group.findMany({
      where: user.roles.includes('ADMIN')
        ? {}
        : { educatorId: educator?.id ?? '00000000-0000-0000-0000-000000000000' },
      include: {
        program: true,
        period: true,
        schedules: true,
      },
      orderBy: [{ program: { name: 'asc' } }, { code: 'asc' }],
    });

    return groups.map((group) => ({
      id: group.id,
      code: group.code,
      name: group.name,
      programName: group.program.name,
      periodName: group.period.name,
      classroom: group.classroom,
      maxCapacity: group.maxCapacity,
      occupiedCount: group.occupiedCount,
      availableSeats: Math.max(0, group.maxCapacity - group.occupiedCount),
      status: group.status,
      schedule: group.schedules
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.getTime() - b.startTime.getTime())
        .map((schedule) => ({
          dayOfWeek: schedule.dayOfWeek,
          startTime: timeOnly(schedule.startTime),
          endTime: timeOnly(schedule.endTime),
          room: schedule.room,
        })),
    }));
  }

  async groupDetail(user: AuthenticatedUser, groupId: string) {
    const group = await this.assertGroup(user, groupId);
    const [enrollments, indicators, sessions, evaluations] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { groupId, status: { in: ['PREINSCRITO', 'MATRICULADO'] } },
        include: { student: { include: { person: true } } },
      }),
      this.prisma.evaluationIndicator.findMany({
        where: { programId: group.programId, active: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.classSession.findMany({
        where: { groupId },
        orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
        take: 50,
      }),
      this.prisma.evaluation.findMany({
        where: { enrollment: { groupId } },
        include: { indicator: true, scaleLevel: true },
        orderBy: { evaluatedAt: 'desc' },
      }),
    ]);

    const levels = indicators[0]
      ? await this.prisma.evaluationScaleLevel.findMany({
          where: { scaleId: indicators[0].scaleId, active: true },
          orderBy: { order: 'asc' },
        })
      : [];

    return {
      group: {
        id: group.id,
        code: group.code,
        name: group.name,
        programId: group.programId,
        periodId: group.periodId,
        programName: group.program?.name ?? '',
        classroom: group.classroom,
        maxCapacity: group.maxCapacity,
        occupiedCount: group.occupiedCount,
      },
      enrollments: enrollments
        .map((enrollment) => ({
          enrollmentId: enrollment.id,
          studentName:
            `${enrollment.student.person.firstName} ${enrollment.student.person.lastName}`.trim(),
          documentNumber: enrollment.student.person.documentNumber,
        }))
        .sort((a, b) => a.studentName.localeCompare(b.studentName, 'es')),
      indicators: indicators.map((indicator) => ({
        id: indicator.id,
        code: indicator.code,
        name: indicator.name,
      })),
      levels: levels.map((level) => ({
        id: level.id,
        code: level.code,
        label: level.label,
        order: level.order,
      })),
      sessions: sessions.map((session) => this.sessionView(session)),
      evaluations: evaluations.map((evaluation) => ({
        id: evaluation.id,
        enrollmentId: evaluation.enrollmentId,
        indicatorId: evaluation.indicatorId,
        indicatorName: evaluation.indicator.name,
        levelLabel: evaluation.scaleLevel.label,
        comment: evaluation.comment,
        status: evaluation.status,
        evaluatedAt: evaluation.evaluatedAt.toISOString(),
      })),
    };
  }

  private sessionView(session: {
    id: string;
    groupId: string;
    date: Date;
    startTime: Date;
    endTime: Date;
    status: string;
    topic: string | null;
  }) {
    return {
      id: session.id,
      groupId: session.groupId,
      date: session.date.toISOString().slice(0, 10),
      startTime: timeOnly(session.startTime),
      endTime: timeOnly(session.endTime),
      status: session.status,
      topic: session.topic,
    };
  }

  async createSession(
    user: AuthenticatedUser,
    groupId: string,
    body: SessionCreateBody,
    request: FastifyRequest,
  ) {
    await this.assertGroup(user, groupId);
    const date = parseDateOnly(body.date);
    const startTime = parseTime(body.startTime);
    const endTime = parseTime(body.endTime);

    const session = await this.prisma.classSession.upsert({
      where: { groupId_date_startTime: { groupId, date, startTime } },
      update: { endTime, topic: body.topic ?? null },
      create: {
        groupId,
        date,
        startTime,
        endTime,
        topic: body.topic ?? null,
        createdByUserId: user.id,
      },
    });

    await this.audit.record({
      eventType: 'attendance.session_created',
      actorUserId: user.id,
      action: 'CREATE',
      entityType: 'ClassSession',
      entityId: session.id,
      metadata: { groupId, date: body.date },
      ...requestMeta(request),
    });

    return this.sessionView(session);
  }

  async sessionRoster(user: AuthenticatedUser, sessionId: string) {
    const session = await this.prisma.classSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'La sesión no existe.' });
    }
    await this.assertGroup(user, session.groupId);

    const [enrollments, records] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { groupId: session.groupId, status: { in: ['PREINSCRITO', 'MATRICULADO'] } },
        include: { student: { include: { person: true } } },
      }),
      this.prisma.attendanceRecord.findMany({ where: { sessionId } }),
    ]);

    const recordByEnrollment = new Map(records.map((record) => [record.enrollmentId, record]));

    return {
      session: this.sessionView(session),
      roster: enrollments
        .map((enrollment) => {
          const record = recordByEnrollment.get(enrollment.id);
          return {
            enrollmentId: enrollment.id,
            studentName:
              `${enrollment.student.person.firstName} ${enrollment.student.person.lastName}`.trim(),
            documentNumber: enrollment.student.person.documentNumber,
            status: record?.status ?? null,
            note: record?.note ?? null,
            recordedAt: record?.recordedAt.toISOString() ?? null,
          };
        })
        .sort((a, b) => a.studentName.localeCompare(b.studentName, 'es')),
    };
  }

  async saveAttendance(
    user: AuthenticatedUser,
    sessionId: string,
    body: AttendanceSaveBody,
    request: FastifyRequest,
  ) {
    const session = await this.prisma.classSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'La sesión no existe.' });
    }
    await this.assertGroup(user, session.groupId);

    const [enrollments, existingRecords] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { groupId: session.groupId, status: { in: ['PREINSCRITO', 'MATRICULADO'] } },
        select: { id: true, groupId: true, status: true },
      }),
      this.prisma.attendanceRecord.findMany({ where: { sessionId } }),
    ]);

    const now = new Date();
    const result = evaluateAttendanceBatch({
      session: {
        id: session.id,
        groupId: session.groupId,
        date: session.date.toISOString().slice(0, 10),
        status: session.status as ClassSessionStatus,
      },
      enrollments: enrollments.map((enrollment) => ({
        id: enrollment.id,
        groupId: enrollment.groupId,
        status: enrollment.status,
      })),
      existingRecords: existingRecords.map(
        (record): AttendanceRecordSnapshot => ({
          id: record.id,
          sessionId: record.sessionId,
          enrollmentId: record.enrollmentId,
          groupId: record.groupId,
          status: record.status as AttendanceStatus,
          note: record.note,
          recordedByUserId: record.recordedByUserId,
          recordedAt: record.recordedAt,
          updatedAt: record.updatedAt,
          version: record.version,
        }),
      ),
      batch: body.records,
      actorUserId: user.id,
      now,
    });
    if (!result.ok) throw result.error;

    await this.prisma.$transaction(async (tx) => {
      for (const change of result.value) {
        if (change.previous) {
          await tx.attendanceRecord.update({
            where: { id: change.previous.id },
            data: {
              status: change.next.status as PrismaAttendanceStatus,
              note: change.next.note ?? null,
              updatedByUserId: user.id,
              updatedAt: now,
              version: change.next.version,
            },
          });
          if (change.history) {
            await tx.attendanceHistory.create({
              data: {
                attendanceRecordId: change.previous.id,
                previousStatus: change.history.previousStatus as PrismaAttendanceStatus,
                newStatus: change.history.newStatus as PrismaAttendanceStatus,
                previousNote: change.history.previousNote ?? null,
                newNote: change.history.newNote ?? null,
                reason: change.history.reason ?? null,
                changedByUserId: user.id,
                changedAt: now,
              },
            });
          }
        } else {
          await tx.attendanceRecord.create({
            data: {
              id: change.next.id,
              sessionId,
              enrollmentId: change.enrollmentId,
              groupId: session.groupId,
              status: change.next.status as PrismaAttendanceStatus,
              note: change.next.note ?? null,
              recordedByUserId: user.id,
              recordedAt: now,
              updatedAt: now,
              version: 1,
            },
          });
        }
      }

      await this.audit.record(
        {
          eventType: 'attendance.saved',
          actorUserId: user.id,
          action: 'UPSERT_BATCH',
          entityType: 'ClassSession',
          entityId: sessionId,
          metadata: { groupId: session.groupId, records: body.records.length },
          ...requestMeta(request),
        },
        tx,
      );
    });

    const records = await this.prisma.attendanceRecord.findMany({
      where: { sessionId },
    });
    return {
      saved: result.value.length,
      summary: summarizeAttendance(records),
    };
  }

  async attendanceSummary(user: AuthenticatedUser, groupId: string) {
    await this.assertGroup(user, groupId);
    const [records, sessionCount] = await Promise.all([
      this.prisma.attendanceRecord.findMany({ where: { groupId } }),
      this.prisma.classSession.count({ where: { groupId, status: { not: 'CANCELLED' } } }),
    ]);
    return { groupId, sessionCount, ...summarizeAttendance(records) };
  }

  async createEvaluation(
    user: AuthenticatedUser,
    body: EvaluationCreateBody,
    request: FastifyRequest,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: body.enrollmentId },
      include: { group: true },
    });
    if (!enrollment) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'La matrícula no existe.' });
    }
    await this.assertGroup(user, enrollment.groupId);

    const [indicator, scaleLevel] = await Promise.all([
      this.prisma.evaluationIndicator.findUnique({ where: { id: body.indicatorId } }),
      this.prisma.evaluationScaleLevel.findUnique({ where: { id: body.scaleLevelId } }),
    ]);
    if (!indicator || !scaleLevel) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'El indicador o el nivel de la escala no existe.',
      });
    }

    const educator = await this.resolveEducator(user);
    const actorEducatorId = enrollment.group.educatorId ?? educator?.id;
    if (!actorEducatorId) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'El grupo no tiene un educador asignado.',
      });
    }

    const result = validateEvaluation({
      enrollment: {
        id: enrollment.id,
        programId: enrollment.programId,
        periodId: enrollment.periodId,
        groupId: enrollment.groupId,
        status: enrollment.status,
      },
      group: { id: enrollment.group.id, educatorId: enrollment.group.educatorId },
      indicator,
      scaleLevel: scaleLevelSnapshot(scaleLevel),
      periodId: enrollment.periodId,
      actorEducatorId,
      actorCanOverride: user.roles.includes('ADMIN'),
      comment: body.comment ?? null,
      now: new Date(),
    });
    if (!result.ok) throw result.error;

    try {
      const evaluation = await this.prisma.evaluation.create({
        data: {
          id: result.value.id,
          enrollmentId: enrollment.id,
          indicatorId: indicator.id,
          periodId: enrollment.periodId,
          educatorId: actorEducatorId,
          scaleLevelId: scaleLevel.id,
          comment: body.comment ?? null,
          catalogVersion: indicator.version,
          status: 'DRAFT',
          createdByUserId: user.id,
        },
      });

      await this.audit.record({
        eventType: 'evaluation.created',
        actorUserId: user.id,
        action: 'CREATE',
        entityType: 'Evaluation',
        entityId: evaluation.id,
        metadata: { enrollmentId: enrollment.id, indicatorId: indicator.id },
        ...requestMeta(request),
      });

      return evaluation;
    } catch (error) {
      if (isP2002(error)) {
        throw new ConflictException({
          code: 'CONFLICT',
          message: 'Ya existe una evaluación para este indicador y periodo.',
        });
      }
      throw error;
    }
  }

  async updateEvaluation(
    user: AuthenticatedUser,
    id: string,
    body: EvaluationUpdateBody,
    request: FastifyRequest,
  ) {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id },
      include: {
        indicator: true,
        scaleLevel: true,
        enrollment: { include: { group: true } },
      },
    });
    if (!evaluation) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'La evaluación no existe.' });
    }
    await this.assertGroup(user, evaluation.enrollment.groupId);

    const scaleLevel = body.scaleLevelId
      ? await this.prisma.evaluationScaleLevel.findUnique({ where: { id: body.scaleLevelId } })
      : evaluation.scaleLevel;
    if (!scaleLevel) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'El nivel de la escala no existe.',
      });
    }

    const snapshot: EvaluationSnapshot = {
      id: evaluation.id,
      enrollmentId: evaluation.enrollmentId,
      indicatorId: evaluation.indicatorId,
      periodId: evaluation.periodId,
      educatorId: evaluation.educatorId,
      scaleLevelId: evaluation.scaleLevelId,
      comment: evaluation.comment,
      status: evaluation.status,
      catalogVersion: evaluation.catalogVersion,
      evaluatedAt: evaluation.evaluatedAt,
    };

    const result = updateEvaluation({
      evaluation: snapshot,
      scaleLevel: scaleLevelSnapshot(scaleLevel),
      indicator: evaluation.indicator,
      comment: body.comment ?? null,
      reason: body.reason ?? null,
      actorUserId: user.id,
      now: new Date(),
    });
    if (!result.ok) throw result.error;

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.evaluation.update({
        where: { id },
        data: {
          scaleLevelId: result.value.evaluation.scaleLevelId,
          comment: result.value.evaluation.comment ?? null,
          catalogVersion: result.value.evaluation.catalogVersion,
          updatedByUserId: user.id,
        },
      });
      if (result.value.history) {
        await tx.evaluationHistory.create({
          data: {
            evaluationId: id,
            previousScaleLevelId: result.value.history.previousScaleLevelId,
            newScaleLevelId: result.value.history.newScaleLevelId,
            previousComment: result.value.history.previousComment ?? null,
            newComment: result.value.history.newComment ?? null,
            reason: result.value.history.reason ?? null,
            changedByUserId: user.id,
          },
        });
      }
      await this.audit.record(
        {
          eventType: 'evaluation.updated',
          actorUserId: user.id,
          action: 'UPDATE',
          entityType: 'Evaluation',
          entityId: id,
          before: { scaleLevelId: snapshot.scaleLevelId, comment: snapshot.comment },
          after: {
            scaleLevelId: result.value.evaluation.scaleLevelId,
            comment: result.value.evaluation.comment,
          },
          ...requestMeta(request),
        },
        tx,
      );
      return saved;
    });

    return updated;
  }

  async publish(
    user: AuthenticatedUser,
    evaluationIds: string[],
    request: FastifyRequest,
  ) {
    const evaluations = await this.prisma.evaluation.findMany({
      where: { id: { in: evaluationIds } },
      include: { enrollment: { include: { group: true } } },
    });
    if (evaluations.length !== evaluationIds.length) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Una o más evaluaciones no existen.',
      });
    }

    for (const evaluation of evaluations) {
      await this.assertGroup(user, evaluation.enrollment.groupId);
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      for (const evaluation of evaluations) {
        const result = publishEvaluation({
          id: evaluation.id,
          enrollmentId: evaluation.enrollmentId,
          indicatorId: evaluation.indicatorId,
          periodId: evaluation.periodId,
          educatorId: evaluation.educatorId,
          scaleLevelId: evaluation.scaleLevelId,
          comment: evaluation.comment,
          status: evaluation.status,
          catalogVersion: evaluation.catalogVersion,
          evaluatedAt: evaluation.evaluatedAt,
        });
        if (!result.ok) throw result.error;
        await tx.evaluation.update({
          where: { id: evaluation.id },
          data: { status: 'PUBLISHED', updatedByUserId: user.id, evaluatedAt: now },
        });
        await this.audit.record(
          {
            eventType: 'evaluation.published',
            actorUserId: user.id,
            action: 'PUBLISH',
            entityType: 'Evaluation',
            entityId: evaluation.id,
            ...requestMeta(request),
          },
          tx,
        );
      }
    });

    return { published: evaluations.length };
  }
}
