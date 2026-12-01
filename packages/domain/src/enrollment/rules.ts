import { DomainError } from '../shared/domain-error.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { newId } from '../shared/ids.ts';
import type {
  EnrollmentDecision,
  EnrollmentSnapshot,
  EnrollmentStatus,
  EvaluateEnrollmentInput,
  EvaluateWithdrawalInput,
  GroupSnapshot,
} from './types.ts';

export const ACTIVE_ENROLLMENT_STATUSES: readonly EnrollmentStatus[] = [
  'PREINSCRITO',
  'MATRICULADO',
];

export function isActiveEnrollment(enrollment: Pick<EnrollmentSnapshot, 'status'>): boolean {
  return ACTIVE_ENROLLMENT_STATUSES.includes(enrollment.status);
}

export function availableSeats(group: Pick<GroupSnapshot, 'maxCapacity' | 'occupiedCount'>): number {
  return Math.max(0, group.maxCapacity - group.occupiedCount);
}

export function evaluateEnrollment(
  input: EvaluateEnrollmentInput,
): Result<EnrollmentDecision, DomainError> {
  const { request, group, existingEnrollments } = input;

  if (group.programId !== request.programId) {
    return err(
      new DomainError('PROGRAM_MISMATCH', 'El grupo no pertenece al programa solicitado.', {
        groupProgramId: group.programId,
        requestedProgramId: request.programId,
      }),
    );
  }

  if (group.periodId !== request.periodId) {
    return err(
      new DomainError('PERIOD_MISMATCH', 'El grupo no pertenece al periodo solicitado.', {
        groupPeriodId: group.periodId,
        requestedPeriodId: request.periodId,
      }),
    );
  }

  if (group.maxCapacity < 0 || group.occupiedCount < 0) {
    return err(
      new DomainError('INVALID_CAPACITY', 'La capacidad del grupo no puede ser negativa.', {
        maxCapacity: group.maxCapacity,
        occupiedCount: group.occupiedCount,
      }),
    );
  }

  if (group.status !== 'OPEN') {
    return err(
      new DomainError('GROUP_NOT_OPEN', 'El grupo no está abierto para matrícula.', {
        status: group.status,
      }),
    );
  }

  if (group.occupiedCount >= group.maxCapacity) {
    return err(
      new DomainError('GROUP_FULL', 'El grupo no tiene cupos disponibles.', {
        maxCapacity: group.maxCapacity,
        occupiedCount: group.occupiedCount,
      }),
    );
  }

  const duplicate = existingEnrollments.find(
    (enrollment) =>
      enrollment.studentId === request.studentId &&
      enrollment.programId === request.programId &&
      enrollment.periodId === request.periodId &&
      isActiveEnrollment(enrollment),
  );

  if (duplicate) {
    return err(
      new DomainError(
        'DUPLICATE_ACTIVE_ENROLLMENT',
        'El estudiante ya tiene una matrícula activa en este programa y periodo.',
        { enrollmentId: duplicate.id },
      ),
    );
  }

  const nextOccupied = group.occupiedCount + 1;
  const enrollment: EnrollmentSnapshot = {
    id: input.enrollmentId ?? newId(),
    studentId: request.studentId,
    programId: request.programId,
    periodId: request.periodId,
    groupId: request.groupId,
    status: input.targetStatus ?? 'MATRICULADO',
  };

  const updatedGroup: GroupSnapshot = {
    ...group,
    occupiedCount: nextOccupied,
    status: nextOccupied >= group.maxCapacity ? 'FULL' : 'OPEN',
  };

  return ok({ enrollment, group: updatedGroup });
}

export function evaluateWithdrawal(
  input: EvaluateWithdrawalInput,
): Result<EnrollmentDecision, DomainError> {
  const { enrollment, group } = input;

  if (!isActiveEnrollment(enrollment)) {
    return err(
      new DomainError('ENROLLMENT_NOT_ACTIVE', 'La matrícula no está activa.', {
        status: enrollment.status,
      }),
    );
  }

  if (group.occupiedCount <= 0) {
    return err(
      new DomainError(
        'OCCUPIED_COUNT_UNDERFLOW',
        'El contador de cupos ocupados ya está en cero; no se puede liberar otro cupo.',
        { groupId: group.id },
      ),
    );
  }

  const nextOccupied = group.occupiedCount - 1;

  return ok({
    enrollment: { ...enrollment, status: 'RETIRADO' },
    group: {
      ...group,
      occupiedCount: nextOccupied,
      status: group.status === 'FULL' ? 'OPEN' : group.status,
    },
  });
}

export function reconcileOccupiedCount(
  group: GroupSnapshot,
  activeEnrollments: readonly EnrollmentSnapshot[],
): GroupSnapshot {
  const occupiedCount = activeEnrollments.filter(
    (enrollment) => enrollment.groupId === group.id && isActiveEnrollment(enrollment),
  ).length;

  return {
    ...group,
    occupiedCount,
    status:
      group.status === 'FULL' && occupiedCount < group.maxCapacity ? 'OPEN' : group.status,
  };
}
