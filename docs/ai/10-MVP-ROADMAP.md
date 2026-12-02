# 10 — Roadmap del MVP

## Fases

### MVP-00 — Fundaciones ✅

- Monorepo, TypeScript, Prettier, EditorConfig.
- Documentación para agentes y ADRs.
- Dominio de matrícula, asistencia y evaluación con tests.
- Contratos Zod.
- Esquema Prisma, semilla, invariantes SQL.
- Esqueleto API (salud, auditoría) y web (público, login).
- Docker Compose, CI, `.env.example`.

### MVP-01 — Identidad, auth, RBAC, auditoría ✅

- Login, logout, refresh rotation (verificado e2e).
- MFA TOTP y generación de códigos de recuperación (aceptarlos en el login queda pendiente).
- Bloqueo por intentos, cambio obligatorio, recuperación.
- Guards de rol/permiso/titularidad.
- Auditoría de login y accesos.
- Pantallas: login completo, cambio de contraseña, MFA.

### MVP-02 — Catálogo e inscripción/matrícula ✅

- `GET /public/programs`, `GET /public/programs/:id/groups`.
- `POST /public/enrollments` transaccional + idempotencia + outbox.
- Creación de persona, estudiante, acudiente y vínculo.
- Consentimientos versionados.
- Confirmación automática configurable.
- Pantalla de inscripción conectada y confirmación.

### MVP-03 — Grupos, docentes y consulta académica ✅

- CRUD de programas, periodos, grupos, horarios y cupos en la pestaña «Estructura» de `/admin`.
- Asignación de educador con validación de choque de horario (D-09).
- `GET /academic/me` para estudiante/acudiente y pantalla "Mi cuenta".
- Escalas e indicadores de evaluación siguen por semilla.

### MVP-04 — Asistencia ✅

- CRUD de sesiones de clase (crear/actualizar desde el panel docente).
- Registro por lote, edición con ventana y motivo.
- Historial.
- Pantalla de lista del docente.

### MVP-05 — Evaluación cualitativa ✅

- Escalas, niveles e indicadores (por semilla).
- Crear/editar/publicar evaluaciones.
- Historial y autoría.
- Pantalla de evaluación del docente y vista del estudiante.

### MVP-06 — Comunicaciones y outbox ✅

- Worker con `SKIP LOCKED`, reintentos y backoff.
- Plantillas de correo.
- Envío de credenciales y confirmaciones.
- Panel de reintentos (admin).

### MVP-07 — Administración y reportes básicos ✅

- Gestión de usuarios y roles.
- Auditoría consultable con filtros.
- Solicitudes de datos (hábeas data).
- Reportes operativos simples (cupos, asistencia).
- Exportación CSV auditada de ocupación y asistencia
  (`GET /admin/reports/occupancy/export` y `GET /admin/reports/attendance/export`, evento
  `report.exported`).

### MVP-08 — Endurecimiento y despliegue 🚧

- Pruebas de concurrencia e idempotencia: ✅ concurrencia al último cupo en
  `apps/api/test/enrollment.concurrency.spec.ts`, con migraciones y seed en CI.
- e2e de flujos críticos: pendiente.
- Backups y restauración.
- Monitoreo, alertas, runbooks.
- Revisión legal y de accesibilidad.
- Despliegue a producción.

## Dependencias entre fases

```
MVP-00 → MVP-01 → MVP-02 → MVP-03 → MVP-04 → MVP-05
                       └──────────────► MVP-06
                                      MVP-07 → MVP-08
```

## Criterio de salida del MVP

Ver `11-ACCEPTANCE.md`.
