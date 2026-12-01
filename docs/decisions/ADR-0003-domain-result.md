# ADR-0003 — Dominio puro con Result

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Las reglas de matrícula, asistencia y evaluación son el corazón del sistema y deben probarse sin
base de datos ni framework. Los errores de negocio deben ser explícitos y mapeables.

## Decisión

Implementar las reglas en `packages/domain` como **funciones puras** que reciben snapshots y un
`now` inyectado, y devuelven `Result<T, DomainError>`. `DomainError` lleva un `code` estable.

## Consecuencias

- Tests rápidos con `node --test`, sin dependencias.
- La API solo orquesta y persiste.
- Prohibido usar `Date.now()` dentro del dominio.
- Los códigos de error se comparten con los contratos de API.
