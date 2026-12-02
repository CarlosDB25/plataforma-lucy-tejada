# MVP-02 — Catálogo público e inscripción/matrícula

- **Estado:** ✅ implementado (concurrencia de cupo pendiente de prueba automatizada)
- **Depende de:** MVP-00, MVP-01
- **Bloquea a:** MVP-03

## Objetivo

Permitir la inscripción en línea con control de cupos, idempotencia y notificación confiable.

## Alcance

- `GET /public/programs`
- `GET /public/programs/:programId/groups`
- `POST /public/enrollments` (transaccional)
- Crear/actualizar `Person`, `Student`, `Guardian`, `StudentGuardian`.
- Consentimientos versionados.
- Confirmación automática configurable (`enrollment.autoConfirm`).
- Outbox: credenciales y confirmación.
- UI de inscripción conectada (ya existe el formulario).

## Archivos a crear

```
apps/api/src/modules/catalog/
apps/api/src/modules/enrollments/
  enrollments.module.ts
  enrollments.controller.ts
  enrollments.service.ts
  enrollment.repository.ts
  dto/
apps/api/src/modules/legal/consents.service.ts
```

## Criterios de aceptación

- [x] El formulario lista programas y grupos reales con cupos.
- [x] Inscripción válida crea matrícula y reserva cupo.
- [ ] Dos inscripciones simultáneas al último cupo: una recibe `GROUP_FULL`.
- [x] Reintento idempotente no duplica.
- [x] Menor exige acudiente y autorización.
- [x] Se crean consentimientos con versión y evidencia.
- [x] Se encola correo en outbox en la misma transacción.
- [x] Auditoría de la matrícula.

## Pruebas

- Integración con Postgres real (Testcontainers o servicio CI).
- Concurrencia e idempotencia.
- Validación de contratos.

## Notas

- Usar `evaluateEnrollment` del dominio; no reimplementar.
- El bloqueo de cupo se hace con `SELECT … FOR UPDATE` sobre el grupo dentro de la transacción;
  falta una prueba automatizada de dos inscripciones simultáneas.
- Ver ADR-0006 y skill `lucy-enrollment`.
