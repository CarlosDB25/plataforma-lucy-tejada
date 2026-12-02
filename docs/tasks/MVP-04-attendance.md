# MVP-04 — Asistencia

- **Estado:** ✅ implementado
- **Depende de:** MVP-03
- **Bloquea a:** MVP-05

## Objetivo

Registrar asistencia por sesión con historial y control de edición.

## Alcance

- CRUD de `ClassSession` (educador/admin).
- `POST /sessions/:sessionId/attendance` (lote).
- Edición con ventana (7 días) y motivo (48 h).
- Historial de cambios.
- Resumen de asistencia para estudiante/acudiente.
- Pantalla de lista del docente.

## Archivos

```
apps/api/src/modules/educator/
apps/web/src/app/(educator)/docente/page.tsx
```

## Criterios de aceptación

- [x] Educador registra asistencia de su grupo.
- [x] Rechaza matrícula inactiva o de otro grupo.
- [x] Rechaza duplicados en el lote.
- [x] Edición fuera de ventana bloqueada.
- [x] Edición tardía exige motivo y deja historial.
- [x] Estudiante ve su porcentaje de asistencia.

## Notas

- Se usa `evaluateAttendanceBatch` y `summarizeAttendance` del dominio; la API solo carga
  snapshots, persiste y audita.
- La ventana y el motivo viven en el dominio, con `now` inyectado.
- Ver skill `lucy-domain`.
