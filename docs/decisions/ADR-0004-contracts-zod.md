# ADR-0004 — Contratos compartidos con Zod

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Web y API deben validar la misma forma de datos y mantener tipos sincronizados. OpenAPI por sí
solo no garantiza validación en runtime.

## Decisión

Definir los contratos en `packages/contracts` con **Zod**. La API valida con esos esquemas y
documenta con OpenAPI; la web infiere tipos.

## Consecuencias

- Una sola fuente de verdad para payloads.
- Validación en runtime y tipos estáticos.
- Mensajes de error en español.
- Cambios de contrato requieren coordinar web y API en el mismo PR.
