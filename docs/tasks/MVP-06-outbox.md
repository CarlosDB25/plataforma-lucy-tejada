# MVP-06 — Comunicaciones y outbox

- **Estado:** ✅ implementado
- **Depende de:** MVP-02
- **Bloquea a:** MVP-07

## Objetivo

Procesar la bandeja de salida de forma confiable y enviar correos transaccionales.

## Alcance

- Worker `apps/worker` con `FOR UPDATE SKIP LOCKED`.
- Reintentos con backoff y estado `DEAD`.
- Plantillas: credenciales, confirmación de matrícula, recuperación y hábeas data.
- Registro en `notification_logs`.
- Panel de reintentos (admin).
- Mailpit en desarrollo.

## Archivos

```
apps/worker/
  src/main.ts
  src/outbox.worker.ts
  src/encryption.ts
  src/templates.ts
  src/mailer.ts
apps/api/src/modules/admin/
```

## Criterios de aceptación

- [x] El worker toma eventos pendientes sin bloquearse.
- [x] Un fallo reintenta con backoff.
- [x] Tras el máximo, queda `DEAD` y visible.
- [x] Los correos se registran en `notification_logs`.
- [x] Las credenciales temporales se cifran y no se registran en logs.
- [x] El worker es idempotente por evento.

## Notas

- Ver ADR-0005.
- No enviar correo dentro de la transacción de negocio.
- `npm run dev` arranca API, web y worker. En Mailpit (`http://localhost:8025`) se verificó la
  entrega de credenciales, confirmaciones y solicitudes de datos.
