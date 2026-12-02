import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

function timeOnly(value: Date): string {
  return value.toISOString().slice(11, 16);
}

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listPrograms() {
    const programs = await this.prisma.program.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, description: true },
    });
    return programs;
  }

  async listGroups(programId: string) {
    const program = await this.prisma.program.findUnique({ where: { id: programId } });
    if (!program || !program.active) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'El programa formativo no existe o no está activo.',
      });
    }

    const groups = await this.prisma.group.findMany({
      where: {
        programId,
        status: { in: ['OPEN', 'FULL'] },
        period: { status: { notIn: ['ARCHIVED', 'FINISHED'] } },
      },
      include: { schedules: true },
      orderBy: { code: 'asc' },
    });

    return groups.map((group) => ({
      id: group.id,
      programId: group.programId,
      periodId: group.periodId,
      code: group.code,
      name: group.name,
      classroom: group.classroom,
      maxCapacity: group.maxCapacity,
      availableSeats: Math.max(0, group.maxCapacity - group.occupiedCount),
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
}
