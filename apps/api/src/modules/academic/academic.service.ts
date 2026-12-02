import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { summarizeAttendance } from '@lucy/domain';
import type { AuthenticatedUser } from '../identity/auth.types';

function timeOnly(value: Date): string {
  return value.toISOString().slice(11, 16);
}

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService) {}

  async studentIdsFor(user: AuthenticatedUser): Promise<string[]> {
    if (user.roles.includes('STUDENT')) {
      const student = await this.prisma.student.findUnique({
        where: { personId: user.personId },
      });
      return student ? [student.id] : [];
    }

    if (user.roles.includes('GUARDIAN')) {
      const guardian = await this.prisma.guardian.findUnique({
        where: { personId: user.personId },
        include: {
          students: {
            where: { status: 'ACTIVE' },
            select: { studentId: true },
          },
        },
      });
      return guardian?.students.map((link) => link.studentId) ?? [];
    }

    return [];
  }

  async summaries(studentIds: string[]) {
    if (studentIds.length === 0) return [];

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        studentId: { in: studentIds },
        status: { in: ['PREINSCRITO', 'MATRICULADO'] },
      },
      include: {
        student: { include: { person: true } },
        program: true,
        group: {
          include: {
            schedules: true,
            educator: { include: { person: true } },
          },
        },
        attendanceRecords: true,
        evaluations: {
          where: { status: 'PUBLISHED' },
          include: { indicator: true, scaleLevel: true },
          orderBy: { evaluatedAt: 'desc' },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    const byStudent = new Map<
      string,
      {
        student: { id: string; fullName: string; documentNumber: string };
        enrollments: Array<{
          id: string;
          programName: string;
          groupCode: string;
          educatorName: string | null;
          classroom: string | null;
          schedule: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
          attendanceRate: number | null;
          evaluations: Array<{
            indicatorName: string;
            levelLabel: string;
            comment: string | null;
            evaluatedAt: string;
          }>;
        }>;
      }
    >();

    for (const enrollment of enrollments) {
      const person = enrollment.student.person;
      const key = enrollment.studentId;
      if (!byStudent.has(key)) {
        byStudent.set(key, {
          student: {
            id: enrollment.studentId,
            fullName: `${person.firstName} ${person.lastName}`.trim(),
            documentNumber: person.documentNumber,
          },
          enrollments: [],
        });
      }

      const attendance = summarizeAttendance(enrollment.attendanceRecords);
      byStudent.get(key)!.enrollments.push({
        id: enrollment.id,
        programName: enrollment.program.name,
        groupCode: enrollment.group.code,
        educatorName: enrollment.group.educator
          ? `${enrollment.group.educator.person.firstName} ${enrollment.group.educator.person.lastName}`.trim()
          : null,
        classroom: enrollment.group.classroom,
        schedule: enrollment.group.schedules
          .sort(
            (a, b) =>
              a.dayOfWeek - b.dayOfWeek || a.startTime.getTime() - b.startTime.getTime(),
          )
          .map((schedule) => ({
            dayOfWeek: schedule.dayOfWeek,
            startTime: timeOnly(schedule.startTime),
            endTime: timeOnly(schedule.endTime),
          })),
        attendanceRate: attendance.attendanceRate,
        evaluations: enrollment.evaluations.map((evaluation) => ({
          indicatorName: evaluation.indicator.name,
          levelLabel: evaluation.scaleLevel.label,
          comment: evaluation.comment,
          evaluatedAt: evaluation.evaluatedAt.toISOString(),
        })),
      });
    }

    return [...byStudent.values()];
  }

  async me(user: AuthenticatedUser) {
    const studentIds = await this.studentIdsFor(user);
    return { students: await this.summaries(studentIds) };
  }

  async student(studentId: string) {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'El estudiante no existe.',
      });
    }
    return { students: await this.summaries([studentId]) };
  }
}
