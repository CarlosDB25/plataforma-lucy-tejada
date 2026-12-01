import { DomainError } from '../shared/domain-error.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { newId } from '../shared/ids.ts';
import { isActiveEnrollment } from '../enrollment/rules.ts';
import type {
  AttendanceChange,
  AttendanceRecordSnapshot,
  AttendanceStatus,
  AttendanceSummary,
  AttendanceSummaryOptions,
  EvaluateAttendanceBatchInput,
} from './types.ts';

export const DEFAULT_EDIT_WINDOW_DAYS = 7;
export const DEFAULT_REASON_THRESHOLD_HOURS = 48;

export function isWithinEditWindow(
  recordedAt: Date,
  now: Date,
  editWindowDays = DEFAULT_EDIT_WINDOW_DAYS,
): boolean {
  const diffMs = now.getTime() - recordedAt.getTime();
  return diffMs <= editWindowDays * 24 * 60 * 60 * 1000;
}

export function requiresEditReason(
  recordedAt: Date,
  now: Date,
  reasonThresholdHours = DEFAULT_REASON_THRESHOLD_HOURS,
): boolean {
  const diffMs = now.getTime() - recordedAt.getTime();
  return diffMs > reasonThresholdHours * 60 * 60 * 1000;
}

export function evaluateAttendanceBatch(
  input: EvaluateAttendanceBatchInput,
): Result<AttendanceChange[], DomainError> {
  const {
    session,
    enrollments,
    existingRecords,
    batch,
    actorUserId,
    now,
    editWindowDays = DEFAULT_EDIT_WINDOW_DAYS,
    reasonThresholdHours = DEFAULT_REASON_THRESHOLD_HOURS,
  } = input;

  if (session.status === 'CANCELLED') {
    return err(
      new DomainError('SESSION_CANCELLED', 'No se puede registrar asistencia en una sesión cancelada.', {
        sessionId: session.id,
      }),
    );
  }

  const seen = new Set<string>();
  for (const item of batch) {
    if (seen.has(item.enrollmentId)) {
      return err(
        new DomainError(
          'DUPLICATE_ATTENDANCE_IN_BATCH',
          'La solicitud contiene el mismo estudiante más de una vez.',
          { enrollmentId: item.enrollmentId },
        ),
      );
    }
    seen.add(item.enrollmentId);
  }

  const enrollmentById = new Map(enrollments.map((enrollment) => [enrollment.id, enrollment]));
  const recordByEnrollmentId = new Map(
    existingRecords.map((record) => [record.enrollmentId, record]),
  );

  const changes: AttendanceChange[] = [];

  for (const item of batch) {
    const enrollment = enrollmentById.get(item.enrollmentId);
    if (!enrollment) {
      return err(
        new DomainError('ENROLLMENT_NOT_IN_GROUP', 'La matrícula no existe en el grupo.', {
          enrollmentId: item.enrollmentId,
        }),
      );
    }

    if (enrollment.groupId !== session.groupId) {
      return err(
        new DomainError(
          'ENROLLMENT_NOT_IN_GROUP',
          'La matrícula no pertenece al grupo de la sesión.',
          { enrollmentId: item.enrollmentId, groupId: enrollment.groupId },
        ),
      );
    }

    if (!isActiveEnrollment(enrollment)) {
      return err(
        new DomainError('ENROLLMENT_NOT_ACTIVE', 'La matrícula no está activa.', {
          enrollmentId: item.enrollmentId,
          status: enrollment.status,
        }),
      );
    }

    const existing = recordByEnrollmentId.get(item.enrollmentId);

    if (!existing) {
      changes.push({
        enrollmentId: item.enrollmentId,
        next: {
          id: input.newRecordId?.(item.enrollmentId) ?? newId(),
          sessionId: session.id,
          enrollmentId: item.enrollmentId,
          groupId: session.groupId,
          status: item.status,
          note: item.note ?? null,
          recordedByUserId: actorUserId,
          recordedAt: now,
          updatedAt: now,
          version: 1,
        },
      });
      continue;
    }

    if (!isWithinEditWindow(existing.recordedAt, now, editWindowDays)) {
      return err(
        new DomainError(
          'ATTENDANCE_EDIT_WINDOW_CLOSED',
          'La ventana de edición de asistencia está cerrada.',
          { recordId: existing.id, editWindowDays },
        ),
      );
    }

    const statusChanged = existing.status !== item.status;
    const noteChanged = (existing.note ?? null) !== (item.note ?? null);

    if (!statusChanged && !noteChanged) {
      continue;
    }

    if (
      requiresEditReason(existing.recordedAt, now, reasonThresholdHours) &&
      !item.reason?.trim()
    ) {
      return err(
        new DomainError(
          'ATTENDANCE_REASON_REQUIRED',
          'Debe indicar el motivo de la modificación de asistencia.',
          { recordId: existing.id, reasonThresholdHours },
        ),
      );
    }

    changes.push({
      enrollmentId: item.enrollmentId,
      previous: existing,
      next: {
        ...existing,
        status: item.status,
        note: item.note ?? null,
        updatedAt: now,
        version: existing.version + 1,
      },
      history: {
        previousStatus: existing.status,
        newStatus: item.status,
        previousNote: existing.note ?? null,
        newNote: item.note ?? null,
        reason: item.reason ?? null,
        changedByUserId: actorUserId,
        changedAt: now,
      },
    });
  }

  return ok(changes);
}

export function summarizeAttendance(
  records: readonly Pick<AttendanceRecordSnapshot, 'status'>[],
  options: AttendanceSummaryOptions = {},
): AttendanceSummary {
  const attendedStatuses = options.attendedStatuses ?? ['PRESENT', 'LATE'];
  const includeJustifiedInDenominator = options.includeJustifiedInDenominator ?? false;

  const counts: Record<AttendanceStatus, number> = {
    PRESENT: 0,
    ABSENT: 0,
    JUSTIFIED: 0,
    LATE: 0,
  };

  for (const record of records) {
    counts[record.status] += 1;
  }

  const denominator = records.filter(
    (record) => includeJustifiedInDenominator || record.status !== 'JUSTIFIED',
  ).length;

  const attended = records.filter((record) => attendedStatuses.includes(record.status)).length;

  return {
    totalRecords: records.length,
    present: counts.PRESENT,
    absent: counts.ABSENT,
    justified: counts.JUSTIFIED,
    late: counts.LATE,
    attendanceRate: denominator === 0 ? null : Math.round((attended / denominator) * 10000) / 100,
  };
}
