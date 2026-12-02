# MVP-07 — Administración y reportes básicos

- **Estado:** ✅ implementado (incluye exportación CSV auditada)
- **Depende de:** MVP-06
- **Bloquea a:** MVP-08

## Objetivo

Dar al equipo administrativo las herramientas mínimas de operación y consulta.

## Alcance

- Gestión de usuarios y roles.
- Consulta de auditoría con filtros.
- Gestión de solicitudes de datos (hábeas data).
- Reportes operativos: cupos por grupo, ocupación, asistencia agregada.
- Exportación CSV (auditada).

## Archivos

```
apps/api/src/common/csv.ts
apps/api/src/modules/admin/
apps/web/src/app/(admin)/admin/page.tsx
```

## Criterios de aceptación

- [x] Admin crea/desactiva usuarios y asigna roles.
- [x] Auditoría filtrable por actor, entidad y fecha.
- [x] Solicitudes de datos con estados y plazos.
- [x] Reporte de ocupación por grupo.
- [x] Exportaciones auditadas y sin PII innecesaria. CSV UTF-8 de ocupación y asistencia en
  `GET /admin/reports/occupancy/export` y `GET /admin/reports/attendance/export`, con evento
  `report.exported` en la misma transacción.

## Notas

- El panel administrativo vive en una sola página con pestañas (usuarios, auditoría, reportes,
  notificaciones y hábeas data) para reducir navegación.
- Los reportes avanzados (CAR-10) quedan fuera del MVP.
- Respetar titularidad y mínimo privilegio.
