# 03 — Modelo de dominio

## Entidades principales

### Persona y cuentas

- **Person**: datos demográficos. Documento único. Puede tener `User`, `Student`, `Guardian` o
  `Educator`.
- **User**: credenciales, estado, MFA, bloqueo. Se relaciona 1:1 con `Person`.
- **Role** / **Permission** / **UserRole** / **RolePermission**: RBAC.
- **AuthSession**: refresh token hasheado, actividad, expiración, revocación.
- **PasswordResetToken**, **MfaRecoveryCode**.

### Actores académicos

- **Student**: rol académico de una persona.
- **Guardian**: acudiente/representante legal.
- **StudentGuardian**: vínculo, parentesco, principal, autorización, vigencia.
- **Educator**: docente, código de empleado, grupos asignados.

### Estructura académica

- **Program**: programa formativo (7 oficiales).
- **Period**: periodo académico con ventana de matrícula y estado.
- **Group**: grupo de un programa en un periodo; capacidad y contador; educador; salón.
- **GroupSchedule**: día, hora inicio/fin, salón.

### Matrícula

- **Enrollment**: estudiante + programa + periodo + grupo; estado
  (`PREINSCRITO`, `MATRICULADO`, `RETIRADO`, `CANCELADO`); idempotencia; autoría.

Invariantes:

- Una sola matrícula activa por estudiante–programa–periodo.
- `occupiedCount` refleja matrículas activas del grupo.
- `0 <= occupiedCount <= maxCapacity`.

### Asistencia

- **ClassSession**: sesión de un grupo en una fecha; estado.
- **AttendanceRecord**: una fila por sesión–matrícula; estado, nota, autor, versión.
- **AttendanceHistory**: cambios con motivo y autor.

### Evaluación

- **EvaluationScale** / **EvaluationScaleLevel**: escala ordinal configurable; nivel con orden y
  valor numérico opcional.
- **EvaluationIndicator**: indicador por programa, versión, activo.
- **Evaluation**: matrícula + indicador + periodo + nivel; estado `DRAFT`/`PUBLISHED`; autor;
  versión de catálogo.
- **EvaluationHistory**: cambios con motivo y autor.

### Legal y operación

- **Consent**: consentimiento versionado por persona/tipo, con evidencia.
- **AuditEvent**: append-only.
- **OutboxEvent** / **NotificationLog**: mensajería confiable.
- **DataSubjectRequest**: solicitudes de hábeas data.
- **IdempotencyKey**: deduplicación de requests.
- **Setting**: configuración por clave.

## Diagrama simplificado

```
Person 1─1 User
Person 1─0..1 Student ──< Enrollment >── Group >── Program
Person 1─0..1 Guardian ──< StudentGuardian >── Student      Group >── Period
Person 1─0..1 Educator ──< Group                            Group ──< ClassSession ──< AttendanceRecord
                                                            Enrollment ──< AttendanceRecord
                                                            Enrollment ──< Evaluation >── EvaluationIndicator
                                                            Evaluation >── EvaluationScaleLevel >── EvaluationScale
```

## Estados

### Enrollment

```
PREINSCRITO ──confirmar──► MATRICULADO
     │                        │
     └──cancelar──► CANCELADO └──retirar──► RETIRADO
```

- `PREINSCRITO` y `MATRICULADO` reservan cupo.
- `RETIRADO` y `CANCELADO` no reservan.
- El retiro libera cupo y conserva historial.

### Group

`DRAFT → OPEN → FULL → CLOSED`, con `CANCELLED` como salida.

### Evaluation

`DRAFT → PUBLISHED`. Editar una publicada exige motivo y deja historial.

## Convenciones

- IDs UUID v4.
- Fechas con hora en UTC; fechas sin hora como `DATE`.
- Enums en mayúsculas.
- Borrado lógico donde la ley o la trazabilidad lo exijan; nunca borrar auditoría.
