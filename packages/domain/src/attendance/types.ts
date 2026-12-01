import type { EnrollmentStatus } from '../enrollment/types.ts';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'JUSTIFIED' | 'LATE';

export type ClassSessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface ClassSessionSnapshot {
  id: string;
  groupId: string;
  date: string;
  status: ClassSessionStatus;
}

export interface EnrollmentRef {
  id: string;
  groupId: string;
  status: EnrollmentStatus;
}

export interface AttendanceRecordSnapshot {
  id: string;
  sessionId: string;
  enrollmentId: string;
  groupId: string;
  status: AttendanceStatus;
  note?: string | null;
  recordedByUserId: string;
  recordedAt: Date;
  updatedAt: Date;
  version: number;
}

export interface AttendanceUpsert {
  enrollmentId: string;
  status: AttendanceStatus;
  note?: string | null;
  reason?: string | null;
}

export interface AttendanceHistoryEntry {
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  previousNote?: string | null;
  newNote?: string | null;
  reason?: string | null;
  changedByUserId: string;
  changedAt: Date;
}

export interface AttendanceChange {
  enrollmentId: string;
  previous?: AttendanceRecordSnapshot;
  next: AttendanceRecordSnapshot;
  history?: AttendanceHistoryEntry;
}

export interface EvaluateAttendanceBatchInput {
  session: ClassSessionSnapshot;
  enrollments: readonly EnrollmentRef[];
  existingRecords: readonly AttendanceRecordSnapshot[];
  batch: readonly AttendanceUpsert[];
  actorUserId: string;
  now: Date;
  editWindowDays?: number;
  reasonThresholdHours?: number;
  newRecordId?: (enrollmentId: string) => string;
}

export interface AttendanceSummaryOptions {
  attendedStatuses?: readonly AttendanceStatus[];
  includeJustifiedInDenominator?: boolean;
}

export interface AttendanceSummary {
  totalRecords: number;
  present: number;
  absent: number;
  justified: number;
  late: number;
  attendanceRate: number | null;
}
