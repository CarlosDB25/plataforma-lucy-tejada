# MVP-07 — Administración y reportes básicos

- **Estado:** ⛔ pendiente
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

## Archivos a crear

```
apps/api/src/modules/admin/
apps/api/src/modules/audit/audit.controller.ts
apps/api/src/modules/reports/
apps/web/src/app/(admin)/admin/usuarios/page.tsx
apps/web/src/app/(admin)/admin/auditoria/page.tsx
apps/web/src/app/(admin)/admin/solicitudes/page.tsx
apps/web/src/app/(admin)/admin/reportes/page.tsx
```

## Criterios de aceptación

- [ ] Admin crea/desactiva usuarios y asigna roles.
- [ ] Auditoría filtrable por actor, entidad y fecha.
- [ ] Solicitudes de datos con estados y plazos.
- [ ] Reporte de ocupación por grupo.
- [ ] Exportaciones auditadas y sin PII innecesaria.

## Notas

- Los reportes avanzados (CAR-10) quedan fuera del MVP.
- Respetar titularidad y mínimo privilegio.
