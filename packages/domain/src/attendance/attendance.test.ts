import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateAttendanceBatch,
  isWithinEditWindow,
  requiresEditReason,
  summarizeAttendance,
} from './rules.ts';
import type {
  AttendanceRecordSnapshot,
  ClassSessionSnapshot,
  EnrollmentRef,
} from './types.ts';

const now = new Date('2026-03-10T12:00:00.000Z');

const session: ClassSessionSnapshot = {
  id: 'session-1',
  groupId: 'group-1',
  date: '2026-03-10',
  status: 'SCHEDULED',
};

const enrollments: EnrollmentRef[] = [
  { id: 'enrollment-1', groupId: 'group-1', status: 'MATRICULADO' },
  { id: 'enrollment-2', groupId: 'group-1', status: 'MATRICULADO' },
  { id: 'enrollment-3', groupId: 'group-2', status: 'MATRICULADO' },
  { id: 'enrollment-4', groupId: 'group-1', status: 'RETIRADO' },
];

const existingRecord: AttendanceRecordSnapshot = {
  id: 'attendance-1',
  sessionId: 'session-1',
  enrollmentId: 'enrollment-1',
  groupId: 'group-1',
  status: 'PRESENT',
  note: null,
  recordedByUserId: 'user-1',
  recordedAt: new Date('2026-03-10T11:00:00.000Z'),
  updatedAt: new Date('2026-03-10T11:00:00.000Z'),
  version: 1,
};

describe('attendance rules', () => {
  it('creates attendance records for a valid batch', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [],
      batch: [
        { enrollmentId: 'enrollment-1', status: 'PRESENT' },
        { enrollmentId: 'enrollment-2', status: 'ABSENT', note: 'Sin aviso' },
      ],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 2);
    assert.equal(result.value[0]?.next.status, 'PRESENT');
    assert.equal(result.value[1]?.next.note, 'Sin aviso');
  });

  it('rejects attendance for a cancelled session', () => {
    const result = evaluateAttendanceBatch({
      session: { ...session, status: 'CANCELLED' },
      enrollments,
      existingRecords: [],
      batch: [{ enrollmentId: 'enrollment-1', status: 'PRESENT' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'SESSION_CANCELLED');
  });

  it('rejects an enrollment from another group', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [],
      batch: [{ enrollmentId: 'enrollment-3', status: 'PRESENT' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'ENROLLMENT_NOT_IN_GROUP');
  });

  it('rejects a withdrawn enrollment', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [],
      batch: [{ enrollmentId: 'enrollment-4', status: 'PRESENT' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'ENROLLMENT_NOT_ACTIVE');
  });

  it('rejects duplicate enrollment ids in the same batch', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [],
      batch: [
        { enrollmentId: 'enrollment-1', status: 'PRESENT' },
        { enrollmentId: 'enrollment-1', status: 'ABSENT' },
      ],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'DUPLICATE_ATTENDANCE_IN_BATCH');
  });

  it('is idempotent when the status and note do not change', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [existingRecord],
      batch: [{ enrollmentId: 'enrollment-1', status: 'PRESENT', note: null }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 0);
  });

  it('updates attendance and creates history within the edit window', () => {
    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [existingRecord],
      batch: [{ enrollmentId: 'enrollment-1', status: 'JUSTIFIED', note: 'Cita médica' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.length, 1);
    assert.equal(result.value[0]?.next.status, 'JUSTIFIED');
    assert.equal(result.value[0]?.next.version, 2);
    assert.equal(result.value[0]?.history?.previousStatus, 'PRESENT');
    assert.equal(result.value[0]?.history?.newStatus, 'JUSTIFIED');
  });

  it('rejects edits outside the edit window', () => {
    const oldRecord: AttendanceRecordSnapshot = {
      ...existingRecord,
      recordedAt: new Date('2026-02-01T11:00:00.000Z'),
    };

    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [oldRecord],
      batch: [{ enrollmentId: 'enrollment-1', status: 'ABSENT' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'ATTENDANCE_EDIT_WINDOW_CLOSED');
  });

  it('requires a reason after the configured threshold', () => {
    const oldRecord: AttendanceRecordSnapshot = {
      ...existingRecord,
      recordedAt: new Date('2026-03-08T11:00:00.000Z'),
    };

    const result = evaluateAttendanceBatch({
      session,
      enrollments,
      existingRecords: [oldRecord],
      batch: [{ enrollmentId: 'enrollment-1', status: 'ABSENT' }],
      actorUserId: 'educator-1',
      now,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'ATTENDANCE_REASON_REQUIRED');
  });

  it('calculates edit windows and reason thresholds', () => {
    assert.equal(isWithinEditWindow(new Date('2026-03-05T12:00:00.000Z'), now), true);
    assert.equal(isWithinEditWindow(new Date('2026-03-01T12:00:00.000Z'), now), false);
    assert.equal(requiresEditReason(new Date('2026-03-08T11:00:00.000Z'), now), true);
    assert.equal(requiresEditReason(new Date('2026-03-10T11:00:00.000Z'), now), false);
  });

  it('summarizes attendance without counting justified absences in the denominator', () => {
    const summary = summarizeAttendance([
      { status: 'PRESENT' },
      { status: 'PRESENT' },
      { status: 'LATE' },
      { status: 'ABSENT' },
      { status: 'JUSTIFIED' },
    ]);

    assert.equal(summary.totalRecords, 5);
    assert.equal(summary.present, 2);
    assert.equal(summary.late, 1);
    assert.equal(summary.absent, 1);
    assert.equal(summary.justified, 1);
    assert.equal(summary.attendanceRate, 75);
  });
});
