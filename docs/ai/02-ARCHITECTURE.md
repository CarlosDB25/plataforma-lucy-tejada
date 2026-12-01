# 02 — Arquitectura

## Vista de contenedores (C4 nivel 2)

| Contenedor | Tecnología | Responsabilidad |
| ---------- | ---------- | --------------- |
| Web | Next.js 15, React 19, Tailwind 4 | UI pública y privada; consume la API |
| API | NestJS 11, Fastify, Prisma | Autenticación, RBAC, negocio, persistencia, auditoría |
| Worker | Node.js | Procesa outbox: correos y tareas diferidas |
| Base de datos | PostgreSQL 16 | Datos, outbox, auditoría, sesiones, idempotencia |
| Correo | SMTP (Mailpit dev / proveedor prod) | Entrega de credenciales y notificaciones |

## Capas de la API

```
Controller  → valida DTO, extrae actor, mapea HTTP
Service     → orquesta transacción, carga snapshots, llama dominio
Domain      → reglas puras (packages/domain)
Repository  → Prisma
```

Regla: **el dominio no conoce Prisma, HTTP ni el reloj global**. Recibe `now` y snapshots.

## Flujo crítico: matrícula

```
POST /public/enrollments
  → validar contrato (Zod)
  → abrir transacción
  → SELECT group FOR UPDATE           (serializa el cupo)
  → cargar matrículas activas del estudiante/programa/periodo
  → domain.evaluateEnrollment(...)    (cupo, duplicado, coherencia)
  → INSERT enrollment
  → UPDATE group.occupiedCount
  → INSERT outbox_event (credenciales/confirmación)
  → INSERT audit_event
  → COMMIT
  → 201 con matrícula
```

Si cualquier paso falla, rollback total. La idempotencia se garantiza con `idempotencyKey` único y
la tabla `idempotency_keys`.

## Flujo de outbox

```
Worker loop:
  BEGIN
  SELECT ... FROM outbox_events
   WHERE status = 'PENDING' AND nextAttemptAt <= now()
   ORDER BY createdAt
   FOR UPDATE SKIP LOCKED
   LIMIT 10
  → marcar PROCESSING
  COMMIT
  → enviar correo
  → marcar SENT o FAILED (con backoff)
```

## Flujo de autenticación

1. `POST /auth/login` con correo y contraseña.
2. Verificar Argon2id, estado de cuenta y bloqueo.
3. Si MFA activo → emitir `challengeToken` y pedir TOTP.
4. Emitir access token corto (JWT) + refresh token rotativo (hash en BD).
5. Cookies `HttpOnly`, `Secure`, `SameSite=Lax`.
6. Cada request valida sesión, rol, permiso y titularidad.

## Límites modulares

- `identity`: usuarios, roles, permisos, sesiones, MFA.
- `people`: personas, estudiantes, acudientes, educadores.
- `academic`: programas, periodos, grupos, horarios.
- `enrollment`: inscripción y matrícula.
- `attendance`: sesiones y asistencia.
- `evaluation`: escalas, indicadores, evaluaciones.
- `communication`: outbox y notificaciones.
- `audit`: eventos.
- `legal`: consentimientos y solicitudes de datos.

Cada módulo expone servicios; no accede a tablas de otro módulo directamente salvo lectura
justificada.

## Decisiones clave

Ver `docs/decisions/`. Resumen:

- ADR-0001: monorepo npm workspaces.
- ADR-0002: Next.js + NestJS + PostgreSQL.
- ADR-0003: dominio puro con `Result`.
- ADR-0004: contratos Zod.
- ADR-0005: outbox transaccional.
- ADR-0006: matrícula atómica con `FOR UPDATE`.
- ADR-0007: RBAC + titularidad.
- ADR-0008: Argon2id + JWT + refresh rotation + TOTP.
- ADR-0009: auditoría append-only.
- ADR-0010: menores y acudiente.
- ADR-0011: evaluación cualitativa.
- ADR-0012: idioma y convenciones.
- ADR-0013: despliegue PaaS + Postgres administrado.
