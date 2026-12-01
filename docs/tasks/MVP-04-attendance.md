# MVP-04 — Asistencia

- **Estado:** ⛔ pendiente
- **Depende de:** MVP-03
- **Bloquea a:** MVP-05

## Objetivo

Registrar asistencia por sesión con historial y control de edición.

## Alcance

- CRUD de `ClassSession` (educador/admin).
- `POST /groups/:groupId/sessions/:sessionId/attendance` (lote).
- Edición con ventana (7 días) y motivo (48 h).
- Historial de cambios.
- Resumen de asistencia para estudiante/acudiente.
- Pantalla de lista del docente.

## Archivos a crear

```
apps/api/src/modules/attendance/
  attendance.module.ts
  attendance.controller.ts
  attendance.service.ts
apps/web/src/app/(educator)/docente/grupos/[groupId]/asistencia/page.tsx
```

## Criterios de aceptación

- [ ] Educador registra asistencia de su grupo.
- [ ] Rechaza matrícula inactiva o de otro grupo.
- [ ] Rechaza duplicados en el lote.
- [ ] Edición fuera de ventana bloqueada.
- [ ] Edición tardía exige motivo y deja historial.
- [ ] Estudiante ve su porcentaje de asistencia.

## Notas

- Usar `evaluateAttendanceBatch`.
- Inyectar `now`.
- Ver skill `lucy-domain`.
