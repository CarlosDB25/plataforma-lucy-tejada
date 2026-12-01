export type EnrollmentStatus = 'PREINSCRITO' | 'MATRICULADO' | 'RETIRADO' | 'CANCELADO';

export type GroupStatus = 'DRAFT' | 'OPEN' | 'FULL' | 'CLOSED' | 'CANCELLED';

export interface GroupSnapshot {
  id: string;
  programId: string;
  periodId: string;
  maxCapacity: number;
  occupiedCount: number;
  status: GroupStatus;
}

export interface EnrollmentSnapshot {
  id: string;
  studentId: string;
  programId: string;
  periodId: string;
  groupId: string;
  status: EnrollmentStatus;
}

export interface EnrollmentRequest {
  studentId: string;
  programId: string;
  periodId: string;
  groupId: string;
}

export interface EnrollmentDecision {
  enrollment: EnrollmentSnapshot;
  group: GroupSnapshot;
}

export type EnrollmentTargetStatus = Extract<EnrollmentStatus, 'PREINSCRITO' | 'MATRICULADO'>;

export interface EvaluateEnrollmentInput {
  request: EnrollmentRequest;
  group: GroupSnapshot;
  existingEnrollments: readonly EnrollmentSnapshot[];
  targetStatus?: EnrollmentTargetStatus;
  enrollmentId?: string;
}

export interface EvaluateWithdrawalInput {
  enrollment: EnrollmentSnapshot;
  group: GroupSnapshot;
  reason?: string;
}
