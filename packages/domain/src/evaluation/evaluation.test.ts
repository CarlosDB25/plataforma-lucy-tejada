import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  publishEvaluation,
  summarizeEvaluations,
  updateEvaluation,
  validateEvaluation,
} from './rules.ts';
import type {
  EvaluationEnrollmentRef,
  EvaluationGroupRef,
  EvaluationSnapshot,
  IndicatorSnapshot,
  ScaleLevelSnapshot,
} from './types.ts';

const enrollment: EvaluationEnrollmentRef = {
  id: 'enrollment-1',
  programId: 'program-1',
  periodId: 'period-1',
  groupId: 'group-1',
  status: 'MATRICULADO',
};

const group: EvaluationGroupRef = { id: 'group-1', educatorId: 'educator-1' };

const indicator: IndicatorSnapshot = {
  id: 'indicator-1',
  programId: 'program-1',
  scaleId: 'scale-1',
  code: 'TECNICA',
  name: 'Técnica',
  version: 1,
  active: true,
};

const scaleLevel: ScaleLevelSnapshot = {
  id: 'level-2',
  scaleId: 'scale-1',
  code: 'ADEQUATE',
  label: 'Adecuado',
  order: 2,
  numericValue: null,
  active: true,
};

const evaluation: EvaluationSnapshot = {
  id: 'evaluation-1',
  enrollmentId: 'enrollment-1',
  indicatorId: 'indicator-1',
  periodId: 'period-1',
  educatorId: 'educator-1',
  scaleLevelId: 'level-1',
  comment: null,
  status: 'DRAFT',
  catalogVersion: 1,
  evaluatedAt: new Date('2026-03-10T12:00:00.000Z'),
};

describe('qualitative evaluation rules', () => {
  it('creates a draft evaluation for the assigned educator', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator,
      scaleLevel,
      periodId: 'period-1',
      actorEducatorId: 'educator-1',
      comment: 'Muestra buena técnica.',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.status, 'DRAFT');
    assert.equal(result.value.catalogVersion, 1);
  });

  it('rejects an inactive indicator', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator: { ...indicator, active: false },
      scaleLevel,
      periodId: 'period-1',
      actorEducatorId: 'educator-1',
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INDICATOR_INACTIVE');
  });

  it('rejects an indicator from another program', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator: { ...indicator, programId: 'program-2' },
      scaleLevel,
      periodId: 'period-1',
      actorEducatorId: 'educator-1',
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INDICATOR_PROGRAM_MISMATCH');
  });

  it('rejects a level from another scale', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator,
      scaleLevel: { ...scaleLevel, scaleId: 'scale-2' },
      periodId: 'period-1',
      actorEducatorId: 'educator-1',
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'SCALE_LEVEL_MISMATCH');
  });

  it('rejects an educator who is not assigned to the group', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator,
      scaleLevel,
      periodId: 'period-1',
      actorEducatorId: 'educator-2',
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'EDUCATOR_NOT_ASSIGNED');
  });

  it('allows an administrative override when explicitly enabled', () => {
    const result = validateEvaluation({
      enrollment,
      group,
      indicator,
      scaleLevel,
      periodId: 'period-1',
      actorEducatorId: 'admin-1',
      actorCanOverride: true,
    });

    assert.equal(result.ok, true);
  });

  it('publishes a draft evaluation', () => {
    const result = publishEvaluation(evaluation);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.status, 'PUBLISHED');
  });

  it('does not publish an already published evaluation', () => {
    const result = publishEvaluation({ ...evaluation, status: 'PUBLISHED' });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'EVALUATION_ALREADY_PUBLISHED');
  });

  it('requires a reason to modify a published evaluation', () => {
    const result = updateEvaluation({
      evaluation: { ...evaluation, status: 'PUBLISHED' },
      indicator,
      scaleLevel,
      comment: 'Actualización',
      actorUserId: 'educator-1',
    });

    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'PUBLISHED_EVALUATION_REQUIRES_REASON');
  });

  it('creates history when a published evaluation changes with a reason', () => {
    const result = updateEvaluation({
      evaluation: { ...evaluation, status: 'PUBLISHED' },
      indicator,
      scaleLevel,
      comment: 'Actualización',
      reason: 'Corrección de valoración',
      actorUserId: 'educator-1',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.history?.previousScaleLevelId, 'level-1');
    assert.equal(result.value.history?.newScaleLevelId, 'level-2');
    assert.equal(result.value.history?.reason, 'Corrección de valoración');
  });

  it('does not create history when nothing changes', () => {
    const result = updateEvaluation({
      evaluation: { ...evaluation, scaleLevelId: 'level-2', comment: null },
      indicator,
      scaleLevel,
      comment: null,
      actorUserId: 'educator-1',
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.history, undefined);
  });

  it('does not calculate a numeric average when the scale is qualitative', () => {
    const summary = summarizeEvaluations(
      [{ scaleLevelId: 'level-1' }, { scaleLevelId: 'level-2' }],
      [
        { id: 'level-1', numericValue: null },
        { id: 'level-2', numericValue: null },
      ],
    );

    assert.equal(summary.total, 2);
    assert.equal(summary.average, null);
    assert.equal(summary.distribution['level-1'], 1);
  });

  it('calculates an average only when every level has a numeric value', () => {
    const summary = summarizeEvaluations(
      [{ scaleLevelId: 'level-1' }, { scaleLevelId: 'level-2' }],
      [
        { id: 'level-1', numericValue: 1 },
        { id: 'level-2', numericValue: 3 },
      ],
    );

    assert.equal(summary.average, 2);
  });
});
