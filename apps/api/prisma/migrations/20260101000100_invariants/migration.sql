-- ---------------------------------------------------------------------------
-- Invariantes que Prisma no puede expresar en schema.prisma
-- Ejecutar después de `prisma migrate dev` o incluir en una migración SQL.
-- ---------------------------------------------------------------------------

-- Una sola matrícula activa por estudiante, programa y periodo.
-- PREINSCRITO y MATRICULADO reservan cupo.
CREATE UNIQUE INDEX IF NOT EXISTS enrollments_active_unique
  ON enrollments ("studentId", "programId", "periodId")
  WHERE status IN ('PREINSCRITO', 'MATRICULADO');

-- El contador de cupos nunca puede ser negativo ni superar la capacidad.
ALTER TABLE groups
  ADD CONSTRAINT groups_capacity_check
  CHECK ("maxCapacity" >= 0 AND "occupiedCount" >= 0 AND "occupiedCount" <= "maxCapacity");

-- El grupo debe pertenecer al programa y periodo de la matrícula.
ALTER TABLE groups
  ADD CONSTRAINT groups_id_program_period_unique
  UNIQUE (id, "programId", "periodId");

ALTER TABLE enrollments
  ADD CONSTRAINT enrollments_group_program_period_fk
  FOREIGN KEY ("groupId", "programId", "periodId")
  REFERENCES groups (id, "programId", "periodId");

-- La asistencia debe pertenecer al grupo de la sesión y de la matrícula.
ALTER TABLE enrollments
  ADD CONSTRAINT enrollments_id_group_unique
  UNIQUE (id, "groupId");

ALTER TABLE class_sessions
  ADD CONSTRAINT class_sessions_id_group_unique
  UNIQUE (id, "groupId");

ALTER TABLE attendance_records
  ADD CONSTRAINT attendance_session_group_fk
  FOREIGN KEY ("sessionId", "groupId")
  REFERENCES class_sessions (id, "groupId");

ALTER TABLE attendance_records
  ADD CONSTRAINT attendance_enrollment_group_fk
  FOREIGN KEY ("enrollmentId", "groupId")
  REFERENCES enrollments (id, "groupId");

-- Un solo acudiente principal activo por estudiante.
CREATE UNIQUE INDEX IF NOT EXISTS student_guardians_one_primary
  ON student_guardians ("studentId")
  WHERE "isPrimary" = true AND status = 'ACTIVE';

-- Validaciones temporales básicas.
ALTER TABLE periods
  ADD CONSTRAINT periods_date_order_check
  CHECK ("startDate" <= "endDate" AND "enrollmentStartAt" <= "enrollmentEndAt");

ALTER TABLE group_schedules
  ADD CONSTRAINT group_schedules_day_check
  CHECK ("dayOfWeek" BETWEEN 1 AND 7 AND "endTime" > "startTime");

ALTER TABLE class_sessions
  ADD CONSTRAINT class_sessions_time_check
  CHECK ("endTime" > "startTime");

ALTER TABLE attendance_records
  ADD CONSTRAINT attendance_records_version_check
  CHECK (version >= 1);

ALTER TABLE evaluation_scale_levels
  ADD CONSTRAINT evaluation_scale_levels_order_check
  CHECK ("order" > 0);

-- Auditoría append-only: la aplicación no puede modificar ni borrar eventos.
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events es append-only: no se permite UPDATE ni DELETE';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_events_no_update ON audit_events;
CREATE TRIGGER audit_events_no_update
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_mutation();
