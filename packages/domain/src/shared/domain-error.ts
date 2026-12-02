export type DomainErrorCode =
  | 'GROUP_NOT_OPEN'
  | 'GROUP_FULL'
  | 'GROUP_MISMATCH'
  | 'PROGRAM_MISMATCH'
  | 'PERIOD_MISMATCH'
  | 'INVALID_CAPACITY'
  | 'DUPLICATE_ACTIVE_ENROLLMENT'
  | 'ENROLLMENT_NOT_ACTIVE'
  | 'WITHDRAWAL_NOT_ALLOWED'
  | 'OCCUPIED_COUNT_UNDERFLOW'
  | 'SESSION_CANCELLED'
  | 'ENROLLMENT_NOT_IN_GROUP'
  | 'DUPLICATE_ATTENDANCE_IN_BATCH'
  | 'ATTENDANCE_EDIT_WINDOW_CLOSED'
  | 'ATTENDANCE_REASON_REQUIRED'
  | 'INDICATOR_INACTIVE'
  | 'INDICATOR_PROGRAM_MISMATCH'
  | 'SCALE_LEVEL_MISMATCH'
  | 'EDUCATOR_NOT_ASSIGNED'
  | 'EVALUATION_ALREADY_PUBLISHED'
  | 'EVALUATION_NOT_DRAFT'
  | 'PUBLISHED_EVALUATION_REQUIRES_REASON'
  | 'INVALID_EVALUATION_TRANSITION'
  | 'INVALID_SCHEDULE'
  | 'INVALID_PERIOD_RANGE'
  | 'CAPACITY_BELOW_OCCUPANCY'
  | 'EDUCATOR_SCHEDULE_CONFLICT'
  | 'GROUP_CODE_TAKEN'
  | 'PROGRAM_CODE_TAKEN'
  | 'PERIOD_NAME_TAKEN'
  | 'PERIOD_NOT_OPEN';

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: DomainErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.details = details;
  }
}
