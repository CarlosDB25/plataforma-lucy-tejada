import { z } from 'zod';

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');

export const PersonDataBodySchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  middleName: z.string().max(100).nullable().optional(),
  lastName: z.string().min(1).max(100),
  secondLastName: z.string().max(100).nullable().optional(),
  birthDate: DateOnly,
  gender: z.enum(['FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'OTHER']),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  address: z.string().min(1).max(200),
  neighborhood: z.string().min(1).max(120),
  city: z.string().min(1).max(120).default('Pereira'),
  department: z.string().min(1).max(120).default('Risaralda'),
  country: z.string().min(1).max(120).default('Colombia'),
});

export const GuardianDataBodySchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  birthDate: DateOnly,
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  relationship: z.enum([
    'MOTHER',
    'FATHER',
    'LEGAL_REPRESENTATIVE',
    'GRANDPARENT',
    'SIBLING',
    'OTHER',
  ]),
});

export const EnrollmentCreateBodySchema = z.object({
  idempotencyKey: z.string().min(16).max(128),
  student: PersonDataBodySchema,
  guardian: GuardianDataBodySchema.nullable(),
  programId: z.string().uuid(),
  periodId: z.string().uuid(),
  groupId: z.string().uuid(),
  consents: z.object({
    privacyNoticeVersion: z.string().min(1),
    termsVersion: z.string().min(1),
    dataProcessingAccepted: z.literal(true),
    guardianAuthorizationAccepted: z.boolean(),
  }),
});

export const WithdrawBodySchema = z.object({
  reason: z.string().min(3).max(500),
});

export const EnrollmentQuerySchema = z.object({
  studentId: z.string().uuid().optional(),
  programId: z.string().uuid().optional(),
  periodId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  status: z.enum(['PREINSCRITO', 'MATRICULADO', 'RETIRADO', 'CANCELADO']).optional(),
});

export type EnrollmentCreateBody = z.infer<typeof EnrollmentCreateBodySchema>;
export type WithdrawBody = z.infer<typeof WithdrawBodySchema>;
export type EnrollmentQuery = z.infer<typeof EnrollmentQuerySchema>;
