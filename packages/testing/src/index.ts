import type {
  AttendanceRecordSnapshot,
  ClassSessionSnapshot,
  EnrollmentRef,
  EnrollmentSnapshot,
  GroupSnapshot,
  IndicatorSnapshot,
  ScaleLevelSnapshot,
} from '@lucy/domain';

let counter = 0;

function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function resetFactoryCounter(): void {
  counter = 0;
}

export function aGroup(overrides: Partial<GroupSnapshot> = {}): GroupSnapshot {
  return {
    id: nextId('group'),
    programId: 'program-1',
    periodId: 'period-1',
    maxCapacity: 20,
    occupiedCount: 0,
    status: 'OPEN',
    ...overrides,
  };
}

export function anEnrollment(overrides: Partial<EnrollmentSnapshot> = {}): EnrollmentSnapshot {
  return {
    id: nextId('enrollment'),
    studentId: 'student-1',
    programId: 'program-1',
    periodId: 'period-1',
    groupId: 'group-1',
    status: 'MATRICULADO',
    ...overrides,
  };
}

export function anEnrollmentRef(overrides: Partial<EnrollmentRef> = {}): EnrollmentRef {
  return {
    id: nextId('enrollment'),
    groupId: 'group-1',
    status: 'MATRICULADO',
    ...overrides,
  };
}

export function aSession(overrides: Partial<ClassSessionSnapshot> = {}): ClassSessionSnapshot {
  return {
    id: nextId('session'),
    groupId: 'group-1',
    date: '2026-03-10',
    status: 'SCHEDULED',
    ...overrides,
  };
}

export function anAttendanceRecord(
  overrides: Partial<AttendanceRecordSnapshot> = {},
): AttendanceRecordSnapshot {
  const now = new Date('2026-03-10T12:00:00.000Z');
  return {
    id: nextId('attendance'),
    sessionId: 'session-1',
    enrollmentId: 'enrollment-1',
    groupId: 'group-1',
    status: 'PRESENT',
    note: null,
    recordedByUserId: 'user-1',
    recordedAt: now,
    updatedAt: now,
    version: 1,
    ...overrides,
  };
}

export function anIndicator(overrides: Partial<IndicatorSnapshot> = {}): IndicatorSnapshot {
  return {
    id: nextId('indicator'),
    programId: 'program-1',
    scaleId: 'scale-1',
    code: 'TECNICA',
    name: 'Técnica',
    version: 1,
    active: true,
    ...overrides,
  };
}

export function aScaleLevel(overrides: Partial<ScaleLevelSnapshot> = {}): ScaleLevelSnapshot {
  return {
    id: nextId('level'),
    scaleId: 'scale-1',
    code: 'ADEQUATE',
    label: 'Adecuado',
    order: 2,
    numericValue: null,
    active: true,
    ...overrides,
  };
}
