import { DomainError } from '../shared/domain-error.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { newId } from '../shared/ids.ts';
import { isActiveEnrollment } from '../enrollment/rules.ts';
import type {
  EvaluateEvaluationInput,
  EvaluationSnapshot,
  EvaluationSummary,
  EvaluationUpdateDecision,
  EvaluationUpdateInput,
  ScaleLevelSnapshot,
} from './types.ts';

export function validateEvaluation(
  input: EvaluateEvaluationInput,
): Result<EvaluationSnapshot, DomainError> {
  const {
    enrollment,
    group,
    indicator,
    scaleLevel,
    periodId,
    actorEducatorId,
    actorCanOverride = false,
  } = input;

  if (!isActiveEnrollment(enrollment)) {
    return err(
      new DomainError('ENROLLMENT_NOT_ACTIVE', 'La matrícula no está activa.', {
        enrollmentId: enrollment.id,
        status: enrollment.status,
      }),
    );
  }

  if (enrollment.periodId !== periodId) {
    return err(
      new DomainError('PERIOD_MISMATCH', 'La matrícula no pertenece al periodo evaluado.', {
        enrollmentPeriodId: enrollment.periodId,
        periodId,
      }),
    );
  }

  if (!indicator.active) {
    return err(
      new DomainError('INDICATOR_INACTIVE', 'El indicador de evaluación está inactivo.', {
        indicatorId: indicator.id,
      }),
    );
  }

  if (indicator.programId !== enrollment.programId) {
    return err(
      new DomainError(
        'INDICATOR_PROGRAM_MISMATCH',
        'El indicador no pertenece al programa de la matrícula.',
        { indicatorProgramId: indicator.programId, enrollmentProgramId: enrollment.programId },
      ),
    );
  }

  if (!scaleLevel.active || scaleLevel.scaleId !== indicator.scaleId) {
    return err(
      new DomainError(
        'SCALE_LEVEL_MISMATCH',
        'El nivel seleccionado no pertenece a la escala del indicador.',
        { scaleLevelId: scaleLevel.id, indicatorScaleId: indicator.scaleId },
      ),
    );
  }

  if (!actorCanOverride && group.educatorId !== actorEducatorId) {
    return err(
      new DomainError(
        'EDUCATOR_NOT_ASSIGNED',
        'El educador no está asignado al grupo de la matrícula.',
        { groupId: group.id, actorEducatorId },
      ),
    );
  }

  return ok({
    id: input.evaluationId ?? newId(),
    enrollmentId: enrollment.id,
    indicatorId: indicator.id,
    periodId,
    educatorId: actorEducatorId,
    scaleLevelId: scaleLevel.id,
    comment: input.comment ?? null,
    status: 'DRAFT',
    catalogVersion: indicator.version,
    evaluatedAt: input.now ?? new Date(),
  });
}

export function publishEvaluation(
  evaluation: EvaluationSnapshot,
): Result<EvaluationSnapshot, DomainError> {
  if (evaluation.status !== 'DRAFT') {
    return err(
      new DomainError(
        'EVALUATION_ALREADY_PUBLISHED',
        'La evaluación ya está publicada.',
        { evaluationId: evaluation.id },
      ),
    );
  }

  return ok({ ...evaluation, status: 'PUBLISHED' });
}

export function updateEvaluation(
  input: EvaluationUpdateInput,
): Result<EvaluationUpdateDecision, DomainError> {
  const { evaluation, scaleLevel, indicator, comment, reason } = input;

  if (!indicator.active) {
    return err(
      new DomainError('INDICATOR_INACTIVE', 'El indicador de evaluación está inactivo.', {
        indicatorId: indicator.id,
      }),
    );
  }

  if (!scaleLevel.active || scaleLevel.scaleId !== indicator.scaleId) {
    return err(
      new DomainError(
        'SCALE_LEVEL_MISMATCH',
        'El nivel seleccionado no pertenece a la escala del indicador.',
        { scaleLevelId: scaleLevel.id, indicatorScaleId: indicator.scaleId },
      ),
    );
  }

  if (evaluation.status === 'PUBLISHED' && !reason?.trim()) {
    return err(
      new DomainError(
        'PUBLISHED_EVALUATION_REQUIRES_REASON',
        'Modificar una evaluación publicada exige un motivo.',
        { evaluationId: evaluation.id },
      ),
    );
  }

  const next: EvaluationSnapshot = {
    ...evaluation,
    scaleLevelId: scaleLevel.id,
    comment: comment ?? null,
    catalogVersion: indicator.version,
  };

  const changed = evaluation.scaleLevelId !== next.scaleLevelId || (evaluation.comment ?? null) !== (next.comment ?? null);

  if (!changed) {
    return ok({ evaluation: next });
  }

  return ok({
    evaluation: next,
    history: {
      previousScaleLevelId: evaluation.scaleLevelId,
      newScaleLevelId: next.scaleLevelId,
      previousComment: evaluation.comment ?? null,
      newComment: next.comment ?? null,
      reason: reason ?? null,
      changedByUserId: input.actorUserId,
      changedAt: input.now ?? new Date(),
    },
  });
}

export function summarizeEvaluations(
  evaluations: readonly Pick<EvaluationSnapshot, 'scaleLevelId'>[],
  levels: readonly Pick<ScaleLevelSnapshot, 'id' | 'numericValue'>[],
): EvaluationSummary {
  const distribution: Record<string, number> = {};

  for (const evaluation of evaluations) {
    distribution[evaluation.scaleLevelId] = (distribution[evaluation.scaleLevelId] ?? 0) + 1;
  }

  const allLevelsHaveNumericValue = levels.every(
    (level) => typeof level.numericValue === 'number' && Number.isFinite(level.numericValue),
  );

  if (!allLevelsHaveNumericValue || evaluations.length === 0) {
    return { total: evaluations.length, distribution, average: null };
  }

  const numericByLevelId = new Map(levels.map((level) => [level.id, level.numericValue as number]));
  const total = evaluations.reduce(
    (sum, evaluation) => sum + (numericByLevelId.get(evaluation.scaleLevelId) ?? 0),
    0,
  );

  return {
    total: evaluations.length,
    distribution,
    average: Math.round((total / evaluations.length) * 100) / 100,
  };
}
