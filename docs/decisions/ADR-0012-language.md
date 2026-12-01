# ADR-0012 — Idioma y convenciones

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

El equipo y los usuarios son hispanohablantes; el código y las herramientas tienen convenciones en
inglés.

## Decisión

- **UI y documentación:** español (Colombia).
- **Código:** inglés (variables, funciones, tipos, archivos).
- **Fechas:** `es-CO` en UI; ISO 8601 en API.
- **Commits:** Conventional Commits.

## Consecuencias

- Consistencia y menor ambigüedad.
- Traducciones de enums se hacen en la capa de presentación.
- Los mensajes de error de dominio se escriben en español porque llegan al usuario.
