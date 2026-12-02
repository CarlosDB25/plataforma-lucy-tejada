import { DomainError } from '../shared/domain-error.ts';
import { err, ok, type Result } from '../shared/result.ts';
import type { GroupStatus } from '../enrollment/types.ts';
import type {
  CapacityChangeInput,
  EducatorConflict,
  EducatorConflictInput,
  GroupOpeningInput,
  PeriodRangeInput,
  PeriodStatus,
  ScheduleSlot,
} from './types.ts';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Estados de periodo que permiten abrir un grupo a matrícula. */
export const OPENABLE_PERIOD_STATUSES: readonly PeriodStatus[] = [
  'ENROLLMENT_OPEN',
  'ENROLLMENT_CLOSED',
  'ACTIVE',
];

/** Estados de grupo que exponen cupos al público. */
const OPEN_GROUP_STATUSES: readonly GroupStatus[] = ['OPEN', 'FULL'];

function toMinutes(value: string): number | null {
  const match = TIME_PATTERN.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isDayOfWeek(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

function slotIsValid(slot: ScheduleSlot): boolean {
  if (!isDayOfWeek(slot.dayOfWeek)) return false;
  const start = toMinutes(slot.startTime);
  const end = toMinutes(slot.endTime);
  if (start === null || end === null) return false;
  return end > start;
}

export function validateSchedule(slot: ScheduleSlot): Result<ScheduleSlot, DomainError> {
  if (!slotIsValid(slot)) {
    return err(
      new DomainError(
        'INVALID_SCHEDULE',
        'El horario debe tener un día entre 1 y 7 y una hora final mayor a la inicial.',
        {
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        },
      ),
    );
  }
  return ok(slot);
}

export function validateSchedules(
  slots: readonly ScheduleSlot[],
): Result<ScheduleSlot[], DomainError> {
  const normalized: ScheduleSlot[] = [];
  const seen = new Set<string>();

  for (const slot of slots) {
    const result = validateSchedule(slot);
    if (!result.ok) return result;

    const key = `${slot.dayOfWeek}-${toMinutes(slot.startTime)}`;
    if (seen.has(key)) {
      return err(
        new DomainError(
          'INVALID_SCHEDULE',
          'El grupo tiene dos horarios que inician a la misma hora el mismo día.',
          { dayOfWeek: slot.dayOfWeek, startTime: slot.startTime },
        ),
      );
    }
    seen.add(key);
    normalized.push(slot);
  }

  return ok(normalized);
}

export function validatePeriodRange(
  input: PeriodRangeInput,
): Result<PeriodRangeInput, DomainError> {
  const startDate = Date.parse(input.startDate);
  const endDate = Date.parse(input.endDate);
  const enrollmentStart = Date.parse(input.enrollmentStartAt);
  const enrollmentEnd = Date.parse(input.enrollmentEndAt);

  const invalid =
    Number.isNaN(startDate) ||
    Number.isNaN(endDate) ||
    Number.isNaN(enrollmentStart) ||
    Number.isNaN(enrollmentEnd) ||
    startDate > endDate ||
    enrollmentStart > enrollmentEnd;

  if (invalid) {
    return err(
      new DomainError(
        'INVALID_PERIOD_RANGE',
        'Las fechas del periodo no son válidas: el inicio debe ser anterior o igual al fin.',
        {
          startDate: input.startDate,
          endDate: input.endDate,
          enrollmentStartAt: input.enrollmentStartAt,
          enrollmentEndAt: input.enrollmentEndAt,
        },
      ),
    );
  }

  return ok(input);
}

export function validateCapacityChange(
  input: CapacityChangeInput,
): Result<{ maxCapacity: number }, DomainError> {
  const { occupiedCount, nextMaxCapacity } = input;

  if (!Number.isInteger(nextMaxCapacity) || nextMaxCapacity < 0) {
    return err(
      new DomainError('INVALID_CAPACITY', 'La capacidad debe ser un entero no negativo.', {
        maxCapacity: nextMaxCapacity,
      }),
    );
  }

  if (nextMaxCapacity < occupiedCount) {
    return err(
      new DomainError(
        'CAPACITY_BELOW_OCCUPANCY',
        'No se puede reducir el cupo por debajo de los estudiantes matriculados.',
        { maxCapacity: nextMaxCapacity, occupiedCount },
      ),
    );
  }

  return ok({ maxCapacity: nextMaxCapacity });
}

function overlaps(a: ScheduleSlot, b: ScheduleSlot): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  const aStart = toMinutes(a.startTime);
  const aEnd = toMinutes(a.endTime);
  const bStart = toMinutes(b.startTime);
  const bEnd = toMinutes(b.endTime);
  if (aStart === null || aEnd === null || bStart === null || bEnd === null) return false;
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Verifica que el educador no quede con dos grupos en el mismo horario (decisión D-09).
 * Devuelve error `EDUCATOR_SCHEDULE_CONFLICT` con el grupo que choca.
 */
export function findEducatorConflict(
  input: EducatorConflictInput,
): Result<null, DomainError> {
  const validation = validateSchedules(input.slots);
  if (!validation.ok) return validation;

  for (const group of input.groups) {
    if (group.educatorId !== input.educatorId) continue;
    if (input.excludeGroupId && group.groupId === input.excludeGroupId) continue;
    // Un grupo cancelado o cerrado ya no ocupa la agenda del educador.
    if (group.status === 'CANCELLED' || group.status === 'CLOSED') continue;

    for (const candidate of input.slots) {
      const conflict = group.slots.find((existing) => overlaps(candidate, existing));
      if (conflict) {
        const payload: EducatorConflict = {
          groupId: group.groupId,
          dayOfWeek: conflict.dayOfWeek,
          startTime: conflict.startTime,
          endTime: conflict.endTime,
        };
        return err(
          new DomainError(
            'EDUCATOR_SCHEDULE_CONFLICT',
            'El educador ya tiene un grupo en ese horario.',
            {
              groupId: payload.groupId,
              dayOfWeek: payload.dayOfWeek,
              startTime: payload.startTime,
              endTime: payload.endTime,
            },
          ),
        );
      }
    }
  }

  return ok(null);
}

/**
 * Un grupo solo puede abrirse a matrícula si su periodo ya comenzó a operar
 * (decisión D-10: las fechas son informativas, el control real es el estado del grupo).
 */
export function validateGroupOpening(
  input: GroupOpeningInput,
): Result<GroupStatus, DomainError> {
  const wantsToOpen = OPEN_GROUP_STATUSES.includes(input.groupStatus);
  if (wantsToOpen && !OPENABLE_PERIOD_STATUSES.includes(input.periodStatus)) {
    return err(
      new DomainError(
        'PERIOD_NOT_OPEN',
        'El periodo no está habilitado para abrir grupos a matrícula.',
        { periodStatus: input.periodStatus, groupStatus: input.groupStatus },
      ),
    );
  }
  return ok(input.groupStatus);
}
