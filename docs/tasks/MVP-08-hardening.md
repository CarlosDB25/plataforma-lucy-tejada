# MVP-08 — Endurecimiento y despliegue

- **Estado:** 🚧 en progreso (concurrencia y CI con base de datos completados)
- **Depende de:** MVP-07
- **Bloquea a:** producción

## Objetivo

Llevar el MVP a producción con calidad, seguridad y operación sostenible.

## Alcance

- Pruebas de concurrencia e idempotencia en CI.
- e2e Playwright de flujos críticos.
- Revisión de accesibilidad WCAG 2.1 AA.
- Backups y prueba de restauración.
- Monitoreo, alertas y logs.
- Runbooks de incidentes.
- Revisión legal de textos y retención.
- Despliegue PaaS + Postgres administrado.
- Migración formal de invariantes SQL.

## Avance

- [x] Pruebas de concurrencia al último cupo contra Postgres
  (`apps/api/test/enrollment.concurrency.spec.ts`).
- [x] CI aplica migraciones, carga el seed y ejecuta `npm run test:e2e`.
- [ ] e2e Playwright de flujos críticos.
- [ ] Revisión de accesibilidad, backups, monitoreo y runbooks.

## Criterios de aceptación

- [ ] CI verde con tests de integración y e2e.
- [ ] Cobertura ≥ 70 % en dominio/servicios críticos.
- [ ] RTO/RPO probados.
- [ ] Credenciales demo rotadas.
- [ ] Aviso de privacidad aprobado.
- [ ] Monitoreo y alertas activos.
- [ ] Runbook publicado.

## Notas

- Ver ADR-0013 y `docs/ai/11-ACCEPTANCE.md`.
