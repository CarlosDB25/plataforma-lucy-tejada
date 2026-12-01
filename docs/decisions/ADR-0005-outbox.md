# ADR-0005 — Outbox transaccional en PostgreSQL

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Las notificaciones (credenciales, confirmaciones) no deben perderse ni bloquear la transacción de
negocio. No se quiere introducir un broker externo en el MVP.

## Decisión

Usar el patrón **outbox** en PostgreSQL: la transacción de negocio inserta un `outbox_event`. Un
worker separado toma eventos con `FOR UPDATE SKIP LOCKED`, los procesa y aplica reintentos con
backoff y estado `DEAD` tras el máximo.

## Consecuencias

- Consistencia entre negocio y notificación.
- Sin broker adicional.
- Entrega al menos una vez: los handlers deben ser idempotentes.
- Los secretos temporales (credenciales) se cifran en columnas del evento.
