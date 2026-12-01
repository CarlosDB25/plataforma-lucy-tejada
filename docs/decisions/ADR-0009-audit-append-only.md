# ADR-0009 — Auditoría append-only

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Se exige trazabilidad de accesos y cambios, y la auditoría no debe poder alterarse desde la
aplicación.

## Decisión

Tabla `audit_events` **append-only**, protegida por trigger que rechaza `UPDATE` y `DELETE`.
Registrar login, mutaciones, accesos denegados, lecturas sensibles y exportaciones. Redactar
secretos y PII innecesaria antes de escribir.

## Consecuencias

- Integridad de la traza.
- Crecimiento continuo: requiere política de retención/archivado.
- Sin borrado desde la app; la purga se hace por proceso administrativo controlado.
- La auditoría se escribe en la misma transacción cuando es posible.
