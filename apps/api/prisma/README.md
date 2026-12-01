# Prisma — API Lucy Tejada

## Comandos

```bash
# Desde la raíz del repositorio
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:reset
```

## Orden de aplicación

1. `schema.prisma` define modelos, enums y relaciones.
2. `prisma/migrations/20260101000000_init` crea el esquema base (generada con
   `prisma migrate diff`).
3. `prisma/migrations/20260101000100_invariants` aplica los invariantes que Prisma
   no puede expresar:
   - índice único parcial de matrícula activa,
   - checks de capacidad,
   - FKs compuestas de grupo/programa/periodo y asistencia/sesión,
   - índice de acudiente principal,
   - trigger de auditoría append-only.

Para una base nueva:

```bash
npm run db:migrate      # prisma migrate dev
npm run db:seed
```

> `prisma/sql/001-enrollment-invariants.sql` se conserva como referencia legible;
> la copia canónica que se ejecuta es la de `migrations/20260101000100_invariants`.

## Reglas que no se pueden romper

- `enrollments_active_unique`: una matrícula activa por estudiante–programa–periodo.
- `groups_capacity_check`: `0 <= occupiedCount <= maxCapacity`.
- `attendance_session_group_fk` y `attendance_enrollment_group_fk`: no se puede
  registrar asistencia de un estudiante en un grupo ajeno a la sesión.
- `audit_events_no_update`: la auditoría es append-only.
