import { z } from 'zod';

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');
const TimeOnly = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Formato esperado: HH:mm');

export const SessionCreateBodySchema = z.object({
  date: DateOnly,
  startTime: TimeOnly,
  endTime: TimeOnly,
  topic: z.string().max(300).nullable().optional(),
});

export const AttendanceSaveBodySchema = z.object({
  records: z
    .array(
      z.object({
        enrollmentId: z.string().uuid(),
        status: z.enum(['PRESENT', 'ABSENT', 'JUSTIFIED', 'LATE']),
        note: z.string().max(500).nullable().optional(),
        reason: z.string().max(500).nullable().optional(),
      }),
    )
    .min(1),
});

export const EvaluationCreateBodySchema = z.object({
  enrollmentId: z.string().uuid(),
  indicatorId: z.string().uuid(),
  scaleLevelId: z.string().uuid(),
  comment: z.string().max(2000).nullable().optional(),
});

export const EvaluationUpdateBodySchema = z.object({
  scaleLevelId: z.string().uuid().optional(),
  comment: z.string().max(2000).nullable().optional(),
  reason: z.string().max(500).nullable().optional(),
});

export const EvaluationPublishBodySchema = z.object({
  evaluationIds: z.array(z.string().uuid()).min(1),
});

export type SessionCreateBody = z.infer<typeof SessionCreateBodySchema>;
export type AttendanceSaveBody = z.infer<typeof AttendanceSaveBodySchema>;
export type EvaluationCreateBody = z.infer<typeof EvaluationCreateBodySchema>;
export type EvaluationUpdateBody = z.infer<typeof EvaluationUpdateBodySchema>;
export type EvaluationPublishBody = z.infer<typeof EvaluationPublishBodySchema>;
