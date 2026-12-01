# ADR-0011 — Evaluación cualitativa configurable

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

El centro evalúa por indicadores cualitativos y no ha aprobado una escala numérica. Forzar un
promedio sería inventar una regla de negocio.

## Decisión

Modelar **escalas ordinales** con niveles ordenados y `numericValue` opcional. Los indicadores son
por programa, versionados y activables. Las evaluaciones referencian nivel y guardan la versión del
catálogo. Solo se calcula promedio si **todos** los niveles tienen valor numérico. La escala
inicial del MVP tiene 4 niveles: **Bajo rendimiento, En proceso, Adecuado y Destacado**.

## Consecuencias

- Se puede cambiar la escala sin perder historial.
- La UI muestra distribución y etiquetas, no notas.
- El centro puede aprobar equivalencias después.
- Los cambios en evaluación publicada exigen motivo y dejan historial.
