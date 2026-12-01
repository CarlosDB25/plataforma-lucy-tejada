---
name: lucy-enrollment
description: Implementar o auditar el flujo de inscripción y matrícula (cupos, concurrencia, idempotencia, menores, outbox). Úsalo para cualquier cambio en matrícula.
---

# Skill: matrícula Lucy Tejada

## Cuándo usar

- Endpoint de inscripción/matrícula.
- Cambios de cupo, retiro o confirmación.
- Pruebas de concurrencia o idempotencia.

## Invariantes

1. `occupiedCount <= maxCapacity` siempre.
2. Una matrícula activa (`PREINSCRITO`/`MATRICULADO`) por estudiante–programa–periodo.
3. Retiro libera exactamente un cupo y conserva historial.
4. Reintento con misma `idempotencyKey` devuelve la misma matrícula.
5. Matrícula + contador + auditoría + outbox en **una** transacción.
6. Menor → acudiente obligatorio y autorización.

## Flujo

```
validar contrato
→ BEGIN
→ SELECT group FOR UPDATE
→ cargar matrículas activas
→ evaluateEnrollment
→ INSERT enrollment
→ UPDATE group
→ INSERT audit_event
→ INSERT outbox_event
→ COMMIT
```

## Pruebas obligatorias

- Último cupo: acepta y deja `FULL`.
- Cupo lleno: `GROUP_FULL`.
- Dos requests concurrentes: una gana.
- Duplicado: `DUPLICATE_ACTIVE_ENROLLMENT`.
- Reintento idempotente: no duplica.
- Retiro: libera cupo y no permite doble retiro.
- Menor sin acudiente: rechazo de validación.

## Archivos

- Dominio: `packages/domain/src/enrollment/`.
- Contrato: `packages/contracts/src/index.ts`.
- Esquema: `apps/api/prisma/schema.prisma`.
- Invariantes: `apps/api/prisma/sql/001-enrollment-invariants.sql`.
- UI: `apps/web/src/components/EnrollmentForm.tsx`.

## Errores comunes

- Validar cupo antes de bloquear la fila.
- Actualizar contador con un `count` fuera de la transacción.
- Enviar correo antes del commit.
- Confiar en el `periodId` enviado por el cliente sin validarlo contra el grupo.
