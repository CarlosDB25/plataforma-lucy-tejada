import { z } from 'zod';

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');
const TimeOnly = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato esperado: HH:MM');
const DateTimeValue = z
  .string()
  .min(10)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha y hora inválidas');

const PeriodStatusEnum = z.enum([
  'DRAFT',
  'ENROLLMENT_OPEN',
  'ENROLLMENT_CLOSED',
  'ACTIVE',
  'FINISHED',
  'ARCHIVED',
]);

const GroupStatusEnum = z.enum(['DRAFT', 'OPEN', 'FULL', 'CLOSED', 'CANCELLED']);

export const ScheduleSlotSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  startTime: TimeOnly,
  endTime: TimeOnly,
  room: z.string().max(80).nullable().optional(),
});

export const ProgramCreateBodySchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(2).max(120),
  description: z.string().max(1000).nullable().optional(),
  active: z.boolean().optional(),
});

export const ProgramUpdateBodySchema = z
  .object({
    name: z.string().min(2).max(120),
    description: z.string().max(1000).nullable(),
    active: z.boolean(),
  })
  .partial();

export const PeriodCreateBodySchema = z.object({
  name: z.string().min(3).max(60),
  startDate: DateOnly,
  endDate: DateOnly,
  enrollmentStartAt: DateTimeValue,
  enrollmentEndAt: DateTimeValue,
});

export const PeriodUpdateBodySchema = z
  .object({
    name: z.string().min(3).max(60),
    startDate: DateOnly,
    endDate: DateOnly,
    enrollmentStartAt: DateTimeValue,
    enrollmentEndAt: DateTimeValue,
    status: PeriodStatusEnum,
  })
  .partial();

export const PeriodStatusBodySchema = z.object({ status: PeriodStatusEnum });

export const GroupCreateBodySchema = z.object({
  programId: z.string().uuid(),
  periodId: z.string().uuid(),
  code: z.string().min(1).max(30),
  name: z.string().max(120).nullable().optional(),
  classroom: z.string().max(80).nullable().optional(),
  educatorId: z.string().uuid().nullable().optional(),
  maxCapacity: z.coerce.number().int().min(1).max(500),
  status: GroupStatusEnum.optional(),
  schedules: z.array(ScheduleSlotSchema).max(20).optional(),
});

export const GroupUpdateBodySchema = z
  .object({
    code: z.string().min(1).max(30),
    name: z.string().max(120).nullable(),
    classroom: z.string().max(80).nullable(),
    educatorId: z.string().uuid().nullable(),
    maxCapacity: z.coerce.number().int().min(1).max(500),
    status: GroupStatusEnum,
    schedules: z.array(ScheduleSlotSchema).max(20),
  })
  .partial();

export const GroupSchedulesBodySchema = z.object({
  schedules: z.array(ScheduleSlotSchema).max(20),
});

export const GroupListQuerySchema = z.object({
  programId: z.string().uuid().optional(),
  periodId: z.string().uuid().optional(),
});

export type ScheduleSlotBody = z.infer<typeof ScheduleSlotSchema>;
export type ProgramCreateBody = z.infer<typeof ProgramCreateBodySchema>;
export type ProgramUpdateBody = z.infer<typeof ProgramUpdateBodySchema>;
export type PeriodCreateBody = z.infer<typeof PeriodCreateBodySchema>;
export type PeriodUpdateBody = z.infer<typeof PeriodUpdateBodySchema>;
export type PeriodStatusBody = z.infer<typeof PeriodStatusBodySchema>;
export type GroupCreateBody = z.infer<typeof GroupCreateBodySchema>;
export type GroupUpdateBody = z.infer<typeof GroupUpdateBodySchema>;
export type GroupSchedulesBody = z.infer<typeof GroupSchedulesBodySchema>;
export type GroupListQuery = z.infer<typeof GroupListQuerySchema>;

export { PeriodStatusEnum, GroupStatusEnum };
