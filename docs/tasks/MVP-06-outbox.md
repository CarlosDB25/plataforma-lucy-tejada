# MVP-06 — Comunicaciones y outbox

- **Estado:** ⛔ pendiente
- **Depende de:** MVP-02
- **Bloquea a:** MVP-07

## Objetivo

Procesar la bandeja de salida de forma confiable y enviar correos transaccionales.

## Alcance

- Worker `apps/worker` con `FOR UPDATE SKIP LOCKED`.
- Reintentos con backoff y estado `DEAD`.
- Plantillas: credenciales, confirmación de matrícula, recuperación.
- Registro en `notification_logs`.
- Panel de reintentos (admin).
- Mailpit en desarrollo.

## Archivos a crear

```
apps/worker/
  package.json
  src/main.ts
  src/outbox.worker.ts
  src/handlers/enrollment-confirmed.ts
  src/handlers/credentials.ts
  src/mailer.ts
apps/api/src/modules/communication/
```

## Criterios de aceptación

- [ ] El worker toma eventos pendientes sin bloquearse.
- [ ] Un fallo reintenta con backoff.
- [ ] Tras el máximo, queda `DEAD` y visible.
- [ ] Los correos se registran en `notification_logs`.
- [ ] Las credenciales temporales se cifran y no se registran en logs.
- [ ] El worker es idempotente por evento.

## Notas

- Ver ADR-0005.
- No enviar correo dentro de la transacción de negocio.
