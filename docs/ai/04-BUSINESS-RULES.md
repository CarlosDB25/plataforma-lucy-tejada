# 04 — Reglas de negocio

Reglas implementadas en `packages/domain` y protegidas en base de datos. **No las dupliques ni las
cambies sin test y sin ADR.**

## Matrícula

1. **Cupo máximo**: si `occupiedCount >= maxCapacity`, rechazar con `GROUP_FULL`.
2. **Grupo abierto**: solo se matricula en grupos `OPEN`. `FULL`, `CLOSED`, `CANCELLED`, `DRAFT`
   se rechazan con `GROUP_NOT_OPEN`.
3. **Coherencia**: el grupo debe pertenecer al programa y periodo solicitados
   (`PROGRAM_MISMATCH`, `PERIOD_MISMATCH`).
4. **Matrícula única activa**: un estudiante no puede tener dos matrículas `PREINSCRITO` o
   `MATRICULADO` en el mismo programa y periodo (`DUPLICATE_ACTIVE_ENROLLMENT`).
   - Puede estar en **programas distintos** en el mismo periodo (ver pregunta abierta Q-03).
5. **Retiro**: una matrícula activa pasa a `RETIRADO`, libera exactamente un cupo y deja
   `withdrawnAt`/`withdrawalReason`. No se puede retirar dos veces.
6. **Reconciliación**: `reconcileOccupiedCount` recalcula el contador desde matrículas activas.
7. **Idempotencia**: la inscripción usa `idempotencyKey`; el reintento devuelve la misma matrícula.
8. **Atomicidad**: cupo, matrícula, auditoría y outbox se escriben en una sola transacción con
   `SELECT ... FOR UPDATE` sobre el grupo.
9. **Ventana del periodo**: en el MVP las fechas del periodo son **informativas**; no bloquean la
   matrícula. El control real es el estado del grupo (`OPEN`) y el cupo.
10. **Reingreso**: tras un retiro se crea una **nueva matrícula** si hay cupo; la anterior queda
    `RETIRADO`.
11. **Documentos**: el MVP no exige documentos; solo datos y consentimientos.
12. **Pagos**: la formación es gratuita; no se modelan pagos.

## Asistencia

1. Solo se registra en sesiones no `CANCELLED`.
2. La matrícula debe existir, pertenecer al grupo de la sesión y estar activa.
3. No se permiten matrículas duplicadas en el mismo lote.
4. **Ventana de edición**: por defecto 7 días desde `recordedAt`. Fuera de ella,
   `ATTENDANCE_EDIT_WINDOW_CLOSED`.
5. **Motivo**: si el registro tiene más de 48 h (configurable), la edición exige `reason`
   (`ATTENDANCE_REASON_REQUIRED`).
6. **Idempotencia**: si el estado y la nota no cambian, no se genera escritura ni historial.
7. **Historial**: todo cambio deja `AttendanceHistory` con autor, antes/después y motivo.
8. **Resumen**: los `JUSTIFIED` no cuentan en el denominador por defecto; `PRESENT` y `LATE`
   cuentan como asistencia.

## Evaluación cualitativa

1. Solo matrículas activas y del periodo evaluado.
2. El indicador debe estar activo y pertenecer al programa de la matrícula.
3. El nivel debe estar activo y pertenecer a la escala del indicador.
4. El educador debe estar asignado al grupo, salvo override administrativo explícito.
5. La evaluación nace `DRAFT`; publicar la pasa a `PUBLISHED`.
6. Editar una `PUBLISHED` exige `reason` y deja `EvaluationHistory`.
7. **Sin promedio numérico** salvo que todos los niveles de la escala tengan `numericValue`.
8. La evaluación guarda `catalogVersion` para reproducir el contexto histórico.
9. **Escala oficial del MVP (4 niveles):** Bajo rendimiento, En proceso, Adecuado, Destacado.
   Son ordinales; no hay equivalencia numérica aprobada.

## Seguridad y privacidad

1. Contraseñas con Argon2id; nunca en texto plano ni en logs.
2. MFA TOTP obligatorio para educadores y administrativos (configurable).
3. Bloqueo tras 5 intentos fallidos durante 15 minutos.
4. Sesión inactiva expira a los 30 minutos.
5. RBAC + titularidad: el servidor verifica que el recurso pertenezca al actor.
6. Auditoría de login exitoso/fallido, mutaciones, accesos denegados, lecturas sensibles y
   exportaciones.
7. Sin PII innecesaria en auditoría; secretos redactados.
8. Consentimientos versionados antes del registro.
9. Menores: acudiente como identidad operativa; sin transferencia automática al cumplir 18.

## Configuración (defaults)

| Clave | Default | Nota |
| ----- | ------- | ---- |
| `enrollment.autoConfirm` | `true` | Si `false`, queda `PREINSCRITO` |
| `attendance.editWindowDays` | `7` | Ventana de edición |
| `attendance.reasonThresholdHours` | `48` | Motivo obligatorio |
| `auth.maxFailedAttempts` | `5` | Bloqueo |
| `auth.lockMinutes` | `15` | Duración del bloqueo |
| `auth.sessionInactivityMinutes` | `30` | Expiración por inactividad |
| `auth.mfaRequiredRoles` | `EDUCATOR,ADMIN` | Roles con MFA |

## Decisiones cerradas

- Documentos de matrícula: ninguno en el MVP.
- Escala oficial: 4 niveles ordinales, sin equivalencia numérica.
- Reingreso: nueva matrícula si hay cupo.
- Transferencia al cumplir 18: no automática; proceso administrativo.
- Integración con Alcaldía: fuera del MVP; CSV opcional.
- Pagos: no se modelan (formación gratuita).
- Notificaciones: solo correo.
- Choque de horario docente: se valida y se impide.
- Matrícula fuera de la ventana del periodo: permitida; el control es grupo `OPEN` + cupo.
- Reportes del MVP: cupos/ocupación y asistencia.

## Pendiente institucional (no bloquea el desarrollo)

- Plazo de conservación por tipo de dato (revisión legal).
- Aprobación final de aviso de privacidad y términos (revisión jurídica).
- Proveedor de correo de producción.
- Proveedor PaaS y región.

Ver `docs/product/OPEN-QUESTIONS.md`.
