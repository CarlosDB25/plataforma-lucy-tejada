import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  findEducatorConflict,
  validateCapacityChange,
  validateGroupOpening,
  validatePeriodRange,
  validateSchedule,
  validateSchedules,
} from './rules.ts';
import type { EducatorGroupSnapshot, ScheduleSlot } from './types.ts';

const saturdayMorning: ScheduleSlot = {
  dayOfWeek: 6,
  startTime: '08:00',
  endTime: '10:00',
  room: 'Salón 1',
};

const existingGroup: EducatorGroupSnapshot = {
  groupId: 'group-1',
  educatorId: 'educator-1',
  status: 'OPEN',
  slots: [saturdayMorning],
};

describe('scheduling rules', () => {
  it('accepts a valid schedule slot', () => {
    const result = validateSchedule(saturdayMorning);
    assert.equal(result.ok, true);
  });

  it('rejects an out-of-range weekday', () => {
    const result = validateSchedule({ ...saturdayMorning, dayOfWeek: 8 });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INVALID_SCHEDULE');
  });

  it('rejects a slot whose end time is not after the start', () => {
    const result = validateSchedule({ ...saturdayMorning, startTime: '10:00', endTime: '10:00' });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INVALID_SCHEDULE');
  });

  it('rejects malformed times', () => {
    const result = validateSchedule({ ...saturdayMorning, startTime: '8:00' });
    assert.equal(result.ok, false);
  });

  it('rejects two slots starting at the same time on the same day', () => {
    const result = validateSchedules([
      saturdayMorning,
      { dayOfWeek: 6, startTime: '08:00', endTime: '09:00' },
    ]);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INVALID_SCHEDULE');
  });

  it('accepts a valid period range', () => {
    const result = validatePeriodRange({
      startDate: '2028-02-01',
      endDate: '2028-06-30',
      enrollmentStartAt: '2028-01-10T00:00:00.000Z',
      enrollmentEndAt: '2028-01-31T00:00:00.000Z',
    });
    assert.equal(result.ok, true);
  });

  it('rejects a period whose end date is before its start date', () => {
    const result = validatePeriodRange({
      startDate: '2028-06-30',
      endDate: '2028-02-01',
      enrollmentStartAt: '2028-01-10T00:00:00.000Z',
      enrollmentEndAt: '2028-01-31T00:00:00.000Z',
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INVALID_PERIOD_RANGE');
  });

  it('rejects an enrollment window that ends before it starts', () => {
    const result = validatePeriodRange({
      startDate: '2028-02-01',
      endDate: '2028-06-30',
      enrollmentStartAt: '2028-01-31T00:00:00.000Z',
      enrollmentEndAt: '2028-01-10T00:00:00.000Z',
    });
    assert.equal(result.ok, false);
  });

  it('allows reducing capacity down to the number of enrolled students', () => {
    const result = validateCapacityChange({
      maxCapacity: 20,
      occupiedCount: 12,
      nextMaxCapacity: 12,
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.maxCapacity, 12);
  });

  it('blocks reducing capacity below the occupancy', () => {
    const result = validateCapacityChange({
      maxCapacity: 20,
      occupiedCount: 12,
      nextMaxCapacity: 11,
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'CAPACITY_BELOW_OCCUPANCY');
    assert.equal(result.error.details?.occupiedCount, 12);
  });

  it('rejects a negative or fractional capacity', () => {
    assert.equal(
      validateCapacityChange({ maxCapacity: 10, occupiedCount: 0, nextMaxCapacity: -1 }).ok,
      false,
    );
    assert.equal(
      validateCapacityChange({ maxCapacity: 10, occupiedCount: 0, nextMaxCapacity: 7.5 }).ok,
      false,
    );
  });

  it('detects an educator with overlapping schedules on the same day', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [{ dayOfWeek: 6, startTime: '09:30', endTime: '11:00' }],
      groups: [existingGroup],
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'EDUCATOR_SCHEDULE_CONFLICT');
    assert.equal(result.error.details?.groupId, 'group-1');
  });

  it('does not report a conflict for back-to-back schedules', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [{ dayOfWeek: 6, startTime: '10:00', endTime: '12:00' }],
      groups: [existingGroup],
    });
    assert.equal(result.ok, true);
  });

  it('does not report a conflict on a different day', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [{ dayOfWeek: 7, startTime: '08:00', endTime: '10:00' }],
      groups: [existingGroup],
    });
    assert.equal(result.ok, true);
  });

  it('ignores the group being edited', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [saturdayMorning],
      groups: [existingGroup],
      excludeGroupId: 'group-1',
    });
    assert.equal(result.ok, true);
  });

  it('ignores cancelled groups', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [saturdayMorning],
      groups: [{ ...existingGroup, status: 'CANCELLED' }],
    });
    assert.equal(result.ok, true);
  });

  it('ignores closed groups', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-1',
      slots: [saturdayMorning],
      groups: [{ ...existingGroup, status: 'CLOSED' }],
    });
    assert.equal(result.ok, true);
  });

  it('does not report conflicts for other educators', () => {
    const result = findEducatorConflict({
      educatorId: 'educator-2',
      slots: [saturdayMorning],
      groups: [existingGroup],
    });
    assert.equal(result.ok, true);
  });

  it('blocks opening a group in a draft period', () => {
    const result = validateGroupOpening({ groupStatus: 'OPEN', periodStatus: 'DRAFT' });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'PERIOD_NOT_OPEN');
  });

  it('allows opening a group while enrollment is open', () => {
    const result = validateGroupOpening({
      groupStatus: 'OPEN',
      periodStatus: 'ENROLLMENT_OPEN',
    });
    assert.equal(result.ok, true);
  });

  it('allows keeping a group in draft while the period is in draft', () => {
    const result = validateGroupOpening({ groupStatus: 'DRAFT', periodStatus: 'DRAFT' });
    assert.equal(result.ok, true);
  });
});
