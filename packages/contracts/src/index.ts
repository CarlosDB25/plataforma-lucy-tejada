import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/* Common                                                                     */
/* -------------------------------------------------------------------------- */

export const ApiErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  'GROUP_NOT_OPEN',
  'GROUP_FULL',
  'GROUP_MISMATCH',
  'PROGRAM_MISMATCH',
  'PERIOD_MISMATCH',
  'INVALID_CAPACITY',
  'DUPLICATE_ACTIVE_ENROLLMENT',
  'ENROLLMENT_NOT_ACTIVE',
  'WITHDRAWAL_NOT_ALLOWED',
  'OCCUPIED_COUNT_UNDERFLOW',
  'SESSION_CANCELLED',
  'ENROLLMENT_NOT_IN_GROUP',
  'DUPLICATE_ATTENDANCE_IN_BATCH',
  'ATTENDANCE_EDIT_WINDOW_CLOSED',
  'ATTENDANCE_REASON_REQUIRED',
  'INDICATOR_INACTIVE',
  'INDICATOR_PROGRAM_MISMATCH',
  'SCALE_LEVEL_MISMATCH',
  'EDUCATOR_NOT_ASSIGNED',
  'EVALUATION_ALREADY_PUBLISHED',
  'EVALUATION_NOT_DRAFT',
  'PUBLISHED_EVALUATION_REQUIRES_REASON',
  'INVALID_EVALUATION_TRANSITION',
]);

export const ApiErrorSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string(),
  details: z.record(z.unknown()).optional(),
  requestId: z.string().optional(),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
  });

export const IdSchema = z.string().uuid();

export const DateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');

export const TimeOnlySchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Formato esperado: HH:mm');

/* -------------------------------------------------------------------------- */
/* Auth                                                                       */
/* -------------------------------------------------------------------------- */

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const LoginResponseSchema = z.object({
  status: z.enum(['AUTHENTICATED', 'MFA_REQUIRED', 'PASSWORD_CHANGE_REQUIRED']),
  challengeToken: z.string().optional(),
  user: z
    .object({
      id: IdSchema,
      email: z.string().email(),
      displayName: z.string(),
      roles: z.array(z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN'])),
    })
    .optional(),
});

export const MfaVerifyRequestSchema = z.object({
  challengeToken: z.string().min(1),
  code: z.string().regex(/^\d{6}$/),
});

export const StrongPasswordSchema = z
  .string()
  .min(12, 'La contraseña debe tener al menos 12 caracteres.')
  .regex(/[a-z]/, 'Debe incluir una minúscula.')
  .regex(/[A-Z]/, 'Debe incluir una mayúscula.')
  .regex(/[0-9]/, 'Debe incluir un número.')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir un carácter especial.');

export const ChangePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: StrongPasswordSchema,
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const ForgotPasswordRequestSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordRequestSchema = z
  .object({
    token: z.string().min(1),
    newPassword: StrongPasswordSchema,
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const MfaSetupResponseSchema = z.object({
  secret: z.string(),
  otpauthUrl: z.string(),
});

export const MfaEnableRequestSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

export const MfaDisableRequestSchema = z.object({
  password: z.string().min(1),
});

export const AuthMeResponseSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  displayName: z.string(),
  roles: z.array(z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN'])),
  permissions: z.array(z.string()),
  mfaEnabled: z.boolean(),
  mustChangePassword: z.boolean(),
});

/* -------------------------------------------------------------------------- */
/* Public catalog and enrollment                                              */
/* -------------------------------------------------------------------------- */

export const PublicProgramSchema = z.object({
  id: IdSchema,
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
});

export const PublicGroupSchema = z.object({
  id: IdSchema,
  programId: IdSchema,
  periodId: IdSchema,
  code: z.string(),
  name: z.string().nullable(),
  classroom: z.string().nullable(),
  maxCapacity: z.number().int().min(0),
  availableSeats: z.number().int().min(0),
  schedule: z.array(
    z.object({
      dayOfWeek: z.number().int().min(1).max(7),
      startTime: TimeOnlySchema,
      endTime: TimeOnlySchema,
      room: z.string().nullable(),
    }),
  ),
});

export const PersonDataSchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  middleName: z.string().max(100).nullable().optional(),
  lastName: z.string().min(1).max(100),
  secondLastName: z.string().max(100).nullable().optional(),
  birthDate: DateOnlySchema,
  gender: z.enum(['FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'OTHER']),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  address: z.string().min(1).max(200),
  neighborhood: z.string().min(1).max(120),
  city: z.string().min(1).max(120).default('Pereira'),
  department: z.string().min(1).max(120).default('Risaralda'),
  country: z.string().min(1).max(120).default('Colombia'),
});

export const GuardianDataSchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  birthDate: DateOnlySchema,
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

export const EnrollmentCreateRequestSchema = z.object({
  idempotencyKey: z.string().min(16).max(128),
  student: PersonDataSchema,
  guardian: GuardianDataSchema.nullable(),
  programId: IdSchema,
  periodId: IdSchema,
  groupId: IdSchema,
  consents: z.object({
    privacyNoticeVersion: z.string().min(1),
    termsVersion: z.string().min(1),
    dataProcessingAccepted: z.literal(true),
    guardianAuthorizationAccepted: z.boolean(),
  }),
});

export const EnrollmentResponseSchema = z.object({
  id: IdSchema,
  status: z.enum(['PREINSCRITO', 'MATRICULADO']),
  studentId: IdSchema,
  programId: IdSchema,
  periodId: IdSchema,
  groupId: IdSchema,
  message: z.string(),
});

/* -------------------------------------------------------------------------- */
/* Academic query                                                             */
/* -------------------------------------------------------------------------- */

export const AcademicSummarySchema = z.object({
  student: z.object({
    id: IdSchema,
    fullName: z.string(),
    documentNumber: z.string(),
  }),
  enrollments: z.array(
    z.object({
      id: IdSchema,
      programName: z.string(),
      groupCode: z.string(),
      educatorName: z.string().nullable(),
      classroom: z.string().nullable(),
      schedule: z.array(
        z.object({
          dayOfWeek: z.number().int().min(1).max(7),
          startTime: TimeOnlySchema,
          endTime: TimeOnlySchema,
        }),
      ),
      attendanceRate: z.number().nullable(),
      evaluations: z.array(
        z.object({
          indicatorName: z.string(),
          levelLabel: z.string(),
          comment: z.string().nullable(),
          evaluatedAt: z.string().datetime(),
        }),
      ),
    }),
  ),
});

/* -------------------------------------------------------------------------- */
/* Attendance                                                                 */
/* -------------------------------------------------------------------------- */

export const AttendanceStatusSchema = z.enum(['PRESENT', 'ABSENT', 'JUSTIFIED', 'LATE']);

export const AttendanceBatchRequestSchema = z.object({
  records: z
    .array(
      z.object({
        enrollmentId: IdSchema,
        status: AttendanceStatusSchema,
        note: z.string().max(500).nullable().optional(),
        reason: z.string().max(500).nullable().optional(),
      }),
    )
    .min(1),
});

export const AttendanceReportSchema = z.object({
  groupId: IdSchema,
  sessionCount: z.number().int().min(0),
  totalRecords: z.number().int().min(0),
  present: z.number().int().min(0),
  absent: z.number().int().min(0),
  justified: z.number().int().min(0),
  late: z.number().int().min(0),
  attendanceRate: z.number().nullable(),
});

/* -------------------------------------------------------------------------- */
/* Qualitative evaluation                                                     */
/* -------------------------------------------------------------------------- */

export const EvaluationCreateRequestSchema = z.object({
  enrollmentId: IdSchema,
  indicatorId: IdSchema,
  periodId: IdSchema,
  scaleLevelId: IdSchema,
  comment: z.string().max(2000).nullable().optional(),
});

export const EvaluationUpdateRequestSchema = EvaluationCreateRequestSchema.partial().extend({
  reason: z.string().max(500).nullable().optional(),
});

export const EvaluationPublishRequestSchema = z.object({
  evaluationIds: z.array(IdSchema).min(1),
});

/* -------------------------------------------------------------------------- */
/* Legal / data subject requests                                              */
/* -------------------------------------------------------------------------- */

export const DataSubjectRequestCreateSchema = z.object({
  type: z.enum(['ACCESS', 'RECTIFICATION', 'SUPPRESSION', 'REVOCATION']),
  description: z.string().min(10).max(2000),
  requesterEmail: z.string().email(),
  requesterDocumentNumber: z.string().min(3).max(30),
});

export const ConsentVersionSchema = z.object({
  type: z.enum(['PRIVACY_NOTICE', 'TERMS_OF_USE']),
  version: z.string(),
  effectiveAt: z.string().datetime(),
  url: z.string().url(),
});

/* -------------------------------------------------------------------------- */
/* Academic, educator and admin                                               */
/* -------------------------------------------------------------------------- */

export const AcademicSummaryListSchema = z.object({
  students: z.array(AcademicSummarySchema),
});

export const ConsentStatusSchema = z.object({
  privacyNoticeVersion: z.string(),
  termsVersion: z.string(),
  privacyNoticeAccepted: z.boolean(),
  termsAccepted: z.boolean(),
});

export const ConsentAcceptRequestSchema = z.object({
  types: z
    .array(z.enum(['PRIVACY_NOTICE', 'TERMS_OF_USE']))
    .min(1)
    .max(2),
});

export const PublicDataRequestResponseSchema = z.object({
  id: IdSchema,
  status: z.enum(['RECEIVED', 'IN_REVIEW', 'RESOLVED', 'REJECTED']),
  receivedAt: z.string().datetime(),
  dueAt: z.string().datetime().nullable(),
  message: z.string(),
});

export const DataSubjectRequestSchema = z.object({
  id: IdSchema,
  type: z.enum(['ACCESS', 'RECTIFICATION', 'SUPPRESSION', 'REVOCATION']),
  description: z.string(),
  status: z.enum(['RECEIVED', 'IN_REVIEW', 'RESOLVED', 'REJECTED']),
  receivedAt: z.string().datetime(),
  dueAt: z.string().datetime().nullable(),
  resolvedAt: z.string().datetime().nullable(),
  resolution: z.string().nullable(),
});

export const DataSubjectRequestUpdateSchema = z.object({
  status: z.enum(['RECEIVED', 'IN_REVIEW', 'RESOLVED', 'REJECTED']),
  resolution: z.string().max(2000).nullable().optional(),
});

export const AdminUserSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  displayName: z.string(),
  documentNumber: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED']),
  roles: z.array(z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN'])),
  mustChangePassword: z.boolean(),
  createdAt: z.string().datetime(),
});

export const AdminUserCreateRequestSchema = z.object({
  documentType: z.enum(['CC', 'TI', 'CE', 'PA', 'RC']),
  documentNumber: z.string().min(3).max(30),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  birthDate: DateOnlySchema,
  gender: z.enum(['FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY', 'OTHER']),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  address: z.string().min(1).max(200),
  neighborhood: z.string().min(1).max(120),
  roles: z.array(z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN'])).min(1),
});

export const AdminUserUpdateRequestSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED']).optional(),
  roles: z.array(z.enum(['STUDENT', 'GUARDIAN', 'EDUCATOR', 'ADMIN'])).min(1).optional(),
});

export const AuditEventSchema = z.object({
  id: IdSchema,
  eventType: z.string(),
  actorUserId: IdSchema.nullable(),
  actorRole: z.string().nullable(),
  action: z.string(),
  entityType: z.string().nullable(),
  entityId: IdSchema.nullable(),
  result: z.enum(['SUCCESS', 'FAILURE', 'DENIED']),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string().datetime(),
});

export const AuditQuerySchema = z.object({
  actorUserId: IdSchema.optional(),
  eventType: z.string().optional(),
  entityType: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const OutboxEventSchema = z.object({
  id: IdSchema,
  eventType: z.string(),
  aggregateType: z.string(),
  aggregateId: IdSchema,
  status: z.enum(['PENDING', 'PROCESSING', 'SENT', 'FAILED', 'DEAD']),
  attempts: z.number().int().min(0),
  maxAttempts: z.number().int().min(1),
  lastError: z.string().nullable(),
  createdAt: z.string().datetime(),
  processedAt: z.string().datetime().nullable(),
});

export const NotificationLogSchema = z.object({
  id: IdSchema,
  outboxEventId: IdSchema,
  recipientEmail: z.string().email(),
  templateCode: z.string(),
  status: z.enum(['PENDING', 'SENT', 'FAILED']),
  error: z.string().nullable(),
  sentAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});

export const EducatorGroupSchema = z.object({
  id: IdSchema,
  code: z.string(),
  name: z.string().nullable(),
  programName: z.string(),
  periodName: z.string(),
  classroom: z.string().nullable(),
  maxCapacity: z.number().int().min(0),
  occupiedCount: z.number().int().min(0),
  availableSeats: z.number().int().min(0),
  status: z.string(),
  schedule: z.array(
    z.object({
      dayOfWeek: z.number().int().min(1).max(7),
      startTime: TimeOnlySchema,
      endTime: TimeOnlySchema,
      room: z.string().nullable(),
    }),
  ),
});

export const SessionCreateRequestSchema = z.object({
  date: DateOnlySchema,
  startTime: TimeOnlySchema,
  endTime: TimeOnlySchema,
  topic: z.string().max(300).nullable().optional(),
});

export const SessionSchema = z.object({
  id: IdSchema,
  groupId: IdSchema,
  date: z.string(),
  startTime: TimeOnlySchema,
  endTime: TimeOnlySchema,
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']),
  topic: z.string().nullable(),
});

export const AttendanceRosterEntrySchema = z.object({
  enrollmentId: IdSchema,
  studentName: z.string(),
  documentNumber: z.string(),
  status: z.enum(['PRESENT', 'ABSENT', 'JUSTIFIED', 'LATE']).nullable(),
  note: z.string().nullable(),
  recordedAt: z.string().datetime().nullable(),
});

export const AttendanceSummarySchema = z.object({
  totalRecords: z.number().int().min(0),
  present: z.number().int().min(0),
  absent: z.number().int().min(0),
  justified: z.number().int().min(0),
  late: z.number().int().min(0),
  attendanceRate: z.number().nullable(),
});

export const EvaluationCatalogSchema = z.object({
  enrollments: z.array(
    z.object({
      enrollmentId: IdSchema,
      studentName: z.string(),
      documentNumber: z.string(),
    }),
  ),
  indicators: z.array(
    z.object({
      id: IdSchema,
      code: z.string(),
      name: z.string(),
    }),
  ),
  levels: z.array(
    z.object({
      id: IdSchema,
      code: z.string(),
      label: z.string(),
      order: z.number().int(),
    }),
  ),
  evaluations: z.array(
    z.object({
      id: IdSchema,
      enrollmentId: IdSchema,
      indicatorId: IdSchema,
      indicatorName: z.string(),
      levelLabel: z.string(),
      comment: z.string().nullable(),
      status: z.enum(['DRAFT', 'PUBLISHED']),
      evaluatedAt: z.string().datetime(),
    }),
  ),
});

export const OccupancyReportRowSchema = z.object({
  groupId: IdSchema,
  groupCode: z.string(),
  programName: z.string(),
  periodName: z.string(),
  maxCapacity: z.number().int().min(0),
  occupiedCount: z.number().int().min(0),
  availableSeats: z.number().int().min(0),
  occupancyRate: z.number().min(0),
  status: z.string(),
});

export const AttendanceReportRowSchema = z.object({
  groupId: IdSchema,
  groupCode: z.string(),
  programName: z.string(),
  sessionCount: z.number().int().min(0),
  totalRecords: z.number().int().min(0),
  present: z.number().int().min(0),
  absent: z.number().int().min(0),
  justified: z.number().int().min(0),
  late: z.number().int().min(0),
  attendanceRate: z.number().nullable(),
});

/* -------------------------------------------------------------------------- */
/* Inferred types                                                             */
/* -------------------------------------------------------------------------- */

export type ApiError = z.infer<typeof ApiErrorSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;
export type MfaVerifyRequest = z.infer<typeof MfaVerifyRequestSchema>;
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;
export type EnrollmentCreateRequest = z.infer<typeof EnrollmentCreateRequestSchema>;
export type EnrollmentResponse = z.infer<typeof EnrollmentResponseSchema>;
export type AcademicSummary = z.infer<typeof AcademicSummarySchema>;
export type AttendanceBatchRequest = z.infer<typeof AttendanceBatchRequestSchema>;
export type EvaluationCreateRequest = z.infer<typeof EvaluationCreateRequestSchema>;
export type DataSubjectRequestCreate = z.infer<typeof DataSubjectRequestCreateSchema>;
export type AcademicSummaryList = z.infer<typeof AcademicSummaryListSchema>;
export type ConsentStatus = z.infer<typeof ConsentStatusSchema>;
export type PublicDataRequestResponse = z.infer<typeof PublicDataRequestResponseSchema>;
export type DataSubjectRequest = z.infer<typeof DataSubjectRequestSchema>;
export type AdminUser = z.infer<typeof AdminUserSchema>;
export type AdminUserCreateRequest = z.infer<typeof AdminUserCreateRequestSchema>;
export type AdminUserUpdateRequest = z.infer<typeof AdminUserUpdateRequestSchema>;
export type AuditEvent = z.infer<typeof AuditEventSchema>;
export type OutboxEvent = z.infer<typeof OutboxEventSchema>;
export type NotificationLog = z.infer<typeof NotificationLogSchema>;
export type EducatorGroup = z.infer<typeof EducatorGroupSchema>;
export type SessionCreateRequest = z.infer<typeof SessionCreateRequestSchema>;
export type Session = z.infer<typeof SessionSchema>;
export type AttendanceRosterEntry = z.infer<typeof AttendanceRosterEntrySchema>;
export type EvaluationCatalog = z.infer<typeof EvaluationCatalogSchema>;
export type OccupancyReportRow = z.infer<typeof OccupancyReportRowSchema>;
export type AttendanceReportRow = z.infer<typeof AttendanceReportRowSchema>;
