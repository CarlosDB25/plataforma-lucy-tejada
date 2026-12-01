import type { EnrollmentStatus } from '../enrollment/types.ts';

export type EvaluationStatus = 'DRAFT' | 'PUBLISHED';

export interface ScaleLevelSnapshot {
  id: string;
  scaleId: string;
  code: string;
  label: string;
  order: number;
  numericValue?: number | null;
  active: boolean;
}

export interface IndicatorSnapshot {
  id: string;
  programId: string;
  scaleId: string;
  code: string;
  name: string;
  version: number;
  active: boolean;
}

export interface EvaluationEnrollmentRef {
  id: string;
  programId: string;
  periodId: string;
  groupId: string;
  status: EnrollmentStatus;
}

export interface EvaluationGroupRef {
  id: string;
  educatorId: string | null;
}

export interface EvaluationSnapshot {
  id: string;
  enrollmentId: string;
  indicatorId: string;
  periodId: string;
  educatorId: string;
  scaleLevelId: string;
  comment?: string | null;
  status: EvaluationStatus;
  catalogVersion: number;
  evaluatedAt: Date;
}

export interface EvaluateEvaluationInput {
  evaluationId?: string;
  enrollment: EvaluationEnrollmentRef;
  group: EvaluationGroupRef;
  indicator: IndicatorSnapshot;
  scaleLevel: ScaleLevelSnapshot;
  periodId: string;
  actorEducatorId: string;
  actorCanOverride?: boolean;
  comment?: string | null;
  now?: Date;
}

export interface EvaluationUpdateInput {
  evaluation: EvaluationSnapshot;
  scaleLevel: ScaleLevelSnapshot;
  indicator: IndicatorSnapshot;
  comment?: string | null;
  reason?: string | null;
  actorUserId: string;
  now?: Date;
}

export interface EvaluationHistoryEntry {
  previousScaleLevelId: string;
  newScaleLevelId: string;
  previousComment?: string | null;
  newComment?: string | null;
  reason?: string | null;
  changedByUserId: string;
  changedAt: Date;
}

export interface EvaluationUpdateDecision {
  evaluation: EvaluationSnapshot;
  history?: EvaluationHistoryEntry;
}

export interface EvaluationSummary {
  total: number;
  distribution: Record<string, number>;
  average: number | null;
}
