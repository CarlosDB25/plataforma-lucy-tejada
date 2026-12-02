import type { GroupStatus } from '../enrollment/types.ts';

export const PERIOD_STATUSES = [
  'DRAFT',
  'ENROLLMENT_OPEN',
  'ENROLLMENT_CLOSED',
  'ACTIVE',
  'FINISHED',
  'ARCHIVED',
] as const;

export type PeriodStatus = (typeof PERIOD_STATUSES)[number];

export interface ScheduleSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room?: string | null;
}

export interface EducatorGroupSnapshot {
  groupId: string;
  educatorId: string | null;
  status: GroupStatus;
  slots: ScheduleSlot[];
}

export interface CapacityChangeInput {
  maxCapacity: number;
  occupiedCount: number;
  nextMaxCapacity: number;
}

export interface PeriodRangeInput {
  startDate: string;
  endDate: string;
  enrollmentStartAt: string;
  enrollmentEndAt: string;
}

export interface EducatorConflictInput {
  educatorId: string;
  slots: ScheduleSlot[];
  groups: readonly EducatorGroupSnapshot[];
  excludeGroupId?: string;
}

export interface EducatorConflict {
  groupId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface GroupOpeningInput {
  groupStatus: GroupStatus;
  periodStatus: PeriodStatus;
}
