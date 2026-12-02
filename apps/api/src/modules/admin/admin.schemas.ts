import { z } from 'zod';

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');
const RoleEnum = z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN']);

export const AdminUserCreateBodySchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  birthDate: DateOnly,
  gender: z.enum(['FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'OTHER']),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  address: z.string().min(1).max(200),
  neighborhood: z.string().min(1).max(120),
  roles: z.array(RoleEnum).min(1),
});

export const AdminUserUpdateBodySchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED']).optional(),
  roles: z.array(RoleEnum).min(1).optional(),
});

export const AuditQueryBodySchema = z.object({
  actorUserId: z.string().uuid().optional(),
  eventType: z.string().optional(),
  entityType: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const DataRequestUpdateBodySchema = z.object({
  status: z.enum(['RECEIVED', 'IN_REVIEW', 'RESOLVED', 'REJECTED']),
  resolution: z.string().max(2000).nullable().optional(),
});

export type AdminUserCreateBody = z.infer<typeof AdminUserCreateBodySchema>;
export type AdminUserUpdateBody = z.infer<typeof AdminUserUpdateBodySchema>;
export type AuditQueryBody = z.infer<typeof AuditQueryBodySchema>;
export type DataRequestUpdateBody = z.infer<typeof DataRequestUpdateBodySchema>;
