import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  availableSeats,
  evaluateEnrollment,
  evaluateWithdrawal,
  isActiveEnrollment,
  reconcileOccupiedCount,
} from './rules.ts';
import type { EnrollmentSnapshot, GroupSnapshot } from './types.ts';

const baseGroup: GroupSnapshot = {
  id: 'group-1',
  programId: 'program-1',
  periodId: 'period-1',
  maxCapacity: 20,
  occupiedCount: 19,
  status: 'OPEN',
};

const baseEnrollment: EnrollmentSnapshot = {
  id: 'enrollment-1',
  studentId: 'student-1',
  programId: 'program-1',
  periodId: 'period-1',
  groupId: 'group-1',
  status: 'MATRICULADO',
};

describe('enrollment rules', () => {
  it('calculates available seats', () => {
    assert.equal(availableSeats(baseGroup), 1);
    assert.equal(availableSeats({ maxCapacity: 10, occupiedCount: 10 }), 0);
    assert.equal(availableSeats({ maxCapacity: 10, occupiedCount: 12 }), 0);
  });

  it('enrolls a student in the last available seat', () => {
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-2',
        programId: 'program-1',
        periodId: 'period-1',
        groupId: 'group-1',
      },
      group: baseGroup,
      existingEnrollments: [],
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.enrollment.status, 'MATRICULADO');
    assert.equal(result.value.group.occupiedCount, 20);
    assert.equal(result.value.group.status, 'FULL');
  });

  it('rejects enrollment when the group is full', () => {
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-2',
        programId: 'program-1',
        periodId: 'period-1',
        groupId: 'group-1',
      },
      group: { ...baseGroup, occupiedCount: 20, status: 'FULL' },
      existingEnrollments: [],
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'GROUP_NOT_OPEN');
  });

  it('rejects a duplicate active enrollment in the same program and period', () => {
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-1',
        programId: 'program-1',
        periodId: 'period-1',
        groupId: 'group-2',
      },
      group: { ...baseGroup, id: 'group-2', occupiedCount: 0 },
      existingEnrollments: [baseEnrollment],
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'DUPLICATE_ACTIVE_ENROLLMENT');
  });

  it('allows re-enrollment after a withdrawal', () => {
    const withdrawn: EnrollmentSnapshot = { ...baseEnrollment, status: 'RETIRADO' };
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-1',
        programId: 'program-1',
        periodId: 'period-1',
        groupId: 'group-1',
      },
      group: { ...baseGroup, occupiedCount: 0 },
      existingEnrollments: [withdrawn],
    });

    assert.equal(result.ok, true);
  });

  it('supports pre-registration without changing the quota rule', () => {
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-3',
        programId: 'program-1',
        periodId: 'period-1',
        groupId: 'group-1',
      },
      group: { ...baseGroup, occupiedCount: 0 },
      existingEnrollments: [],
      targetStatus: 'PREINSCRITO',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.enrollment.status, 'PREINSCRITO');
    assert.equal(result.value.group.occupiedCount, 1);
  });

  it('rejects a group from another program', () => {
    const result = evaluateEnrollment({
      request: {
        studentId: 'student-2',
        programId: 'program-2',
        periodId: 'period-1',
        groupId: 'group-1',
      },
      group: baseGroup,
      existingEnrollments: [],
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'PROGRAM_MISMATCH');
  });

  it('withdraws an active enrollment and frees exactly one seat', () => {
    const result = evaluateWithdrawal({
      enrollment: baseEnrollment,
      group: { ...baseGroup, occupiedCount: 20, status: 'FULL' },
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.enrollment.status, 'RETIRADO');
    assert.equal(result.value.group.occupiedCount, 19);
    assert.equal(result.value.group.status, 'OPEN');
  });

  it('rejects withdrawing an already withdrawn enrollment', () => {
    const result = evaluateWithdrawal({
      enrollment: { ...baseEnrollment, status: 'RETIRADO' },
      group: baseGroup,
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'ENROLLMENT_NOT_ACTIVE');
  });

  it('rejects withdrawal when the counter is already zero', () => {
    const result = evaluateWithdrawal({
      enrollment: baseEnrollment,
      group: { ...baseGroup, occupiedCount: 0 },
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'OCCUPIED_COUNT_UNDERFLOW');
  });

  it('reconciles the occupied count from active enrollments', () => {
    const group: GroupSnapshot = { ...baseGroup, occupiedCount: 99, status: 'FULL' };
    const reconciled = reconcileOccupiedCount(group, [
      baseEnrollment,
      { ...baseEnrollment, id: 'enrollment-2', studentId: 'student-2' },
      { ...baseEnrollment, id: 'enrollment-3', studentId: 'student-3', status: 'RETIRADO' },
      { ...baseEnrollment, id: 'enrollment-4', studentId: 'student-4', groupId: 'group-2' },
    ]);

    assert.equal(reconciled.occupiedCount, 2);
    assert.equal(reconciled.status, 'OPEN');
  });

  it('identifies active statuses', () => {
    assert.equal(isActiveEnrollment({ status: 'MATRICULADO' }), true);
    assert.equal(isActiveEnrollment({ status: 'PREINSCRITO' }), true);
    assert.equal(isActiveEnrollment({ status: 'RETIRADO' }), false);
    assert.equal(isActiveEnrollment({ status: 'CANCELADO' }), false);
  });
});
