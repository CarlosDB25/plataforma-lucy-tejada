# ADR-0006 — Matrícula atómica con FOR UPDATE

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

El riesgo principal es el sobrecupo por concurrencia: dos solicitudes leen el mismo
`occupiedCount` y ambas escriben. También hay riesgo de duplicar matrículas por reintentos.

## Decisión

1. Abrir una transacción y bloquear el grupo con `SELECT ... FOR UPDATE`.
2. Cargar matrículas activas del estudiante–programa–periodo.
3. Ejecutar `evaluateEnrollment` del dominio.
4. Insertar la matrícula y actualizar `occupiedCount` en la misma transacción.
5. Escribir auditoría y outbox en la misma transacción.
6. Garantizar en base de datos:
   - índice único parcial de matrícula activa,
   - `CHECK (0 <= occupiedCount <= maxCapacity)`,
   - FK compuesta grupo–programa–periodo,
   - `idempotencyKey` único.

## Consecuencias

- Nunca se supera el cupo.
- Reintentos no duplican.
- Serialización por grupo: throughput limitado al tiempo de transacción, aceptable para 200
  usuarios concurrentes.
- Se requiere prueba de concurrencia en integración.
