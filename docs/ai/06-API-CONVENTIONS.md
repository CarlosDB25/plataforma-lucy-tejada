# 06 — Convenciones de API

## Base

- Prefijo: `/api/v1`.
- Formato: JSON UTF-8.
- Fechas: ISO 8601 UTC (`2026-11-30T15:00:00.000Z`); fechas sin hora `YYYY-MM-DD`.
- IDs: UUID v4.
- Documentación: Swagger en `/api/docs`.

## Verbos y rutas

| Verbo | Uso |
| ----- | --- |
| GET | Lectura, idempotente |
| POST | Creación o acción |
| PATCH | Actualización parcial |
| PUT | Reemplazo completo (evitar) |
| DELETE | Baja lógica cuando aplique |

Rutas en plural y sustantivos: `/enrollments`, `/groups/:id/attendance`.

## Respuestas

Éxito:

```json
{ "id": "…", "status": "MATRICULADO" }
```

Listas paginadas:

```json
{ "items": [], "page": 1, "pageSize": 20, "total": 0 }
```

Error:

```json
{
  "code": "GROUP_FULL",
  "message": "El grupo no tiene cupos disponibles.",
  "details": { "maxCapacity": 20, "occupiedCount": 20 },
  "requestId": "…"
}
```

## Códigos HTTP

| Situación | HTTP |
| --------- | ---- |
| Éxito | 200 / 201 / 204 |
| Validación | 400 |
| No autenticado | 401 |
| Sin permiso | 403 |
| No encontrado | 404 |
| Conflicto de negocio | 409 |
| Rate limit | 429 |
| Error interno | 500 |

## Errores de dominio

`DomainError.code` se mapea 1:1 a `ApiError.code`:

- `GROUP_NOT_OPEN`, `GROUP_FULL`, `DUPLICATE_ACTIVE_ENROLLMENT`, `ENROLLMENT_NOT_ACTIVE` → 409.
- `PROGRAM_MISMATCH`, `PERIOD_MISMATCH`, `ENROLLMENT_NOT_IN_GROUP` → 422/409.
- `ATTENDANCE_EDIT_WINDOW_CLOSED`, `ATTENDANCE_REASON_REQUIRED` → 409.
- `INDICATOR_INACTIVE`, `SCALE_LEVEL_MISMATCH`, `EDUCATOR_NOT_ASSIGNED` → 422/403.
- `PUBLISHED_EVALUATION_REQUIRES_REASON` → 409.

## Validación

- Entrada validada con Zod (contratos) o class-validator (DTO NestJS).
- `whitelist: true`, `forbidNonWhitelisted: true`.
- Mensajes en español para el usuario final.

## Idempotencia

- Header `Idempotency-Key` o campo `idempotencyKey` en el cuerpo.
- Se guarda hash del request + respuesta.
- Reintento con la misma clave y mismo cuerpo → misma respuesta.
- Misma clave con cuerpo distinto → `409 IDEMPOTENCY_CONFLICT`.

## Paginación, filtros y orden

- `page` (≥1), `pageSize` (1–100, default 20).
- Filtros explícitos por recurso.
- Orden por defecto estable (p. ej. `createdAt desc`).

## Seguridad

- Cookies de sesión; no tokens en `localStorage`.
- CORS restringido.
- Rate limiting en auth e inscripción.
- No exponer trazas internas en producción.

## Versionado

- Cambios incompatibles → `/api/v2`.
- Campos nuevos son aditivos.
- Deprecación anunciada con cabecera `Deprecation`.

## Nombres

- JSON en `camelCase`.
- Enums en `UPPER_SNAKE_CASE`.
- Booleanos con prefijo `is`/`has`/`can`.
