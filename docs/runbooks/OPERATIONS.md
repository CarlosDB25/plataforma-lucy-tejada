# Runbook — Operación

## Arranque

1. Verificar variables de entorno.
2. `docker compose up -d` (o Postgres administrado disponible).
3. `npx prisma migrate deploy`.
4. Aplicar invariantes SQL.
5. Arrancar API, web y worker.
6. Verificar `/api/v1/health`.
7. Verificar envío de correo con Mailpit o proveedor.

## Salud

- `GET /api/v1/health` → `{ status: "ok" }`.
- Revisar logs del worker: eventos `PENDING` atascados.
- Revisar `outbox_events` con `status = 'DEAD'`.

## Outbox atascado

```sql
SELECT status, count(*) FROM outbox_events GROUP BY status;
SELECT * FROM outbox_events WHERE status = 'DEAD' ORDER BY "createdAt" DESC LIMIT 20;
```

Reintentar manualmente (solo admin):

```sql
UPDATE outbox_events
SET status = 'PENDING', "nextAttemptAt" = now(), attempts = 0
WHERE id = '<id>';
```

## Cupos inconsistentes

```sql
-- Detectar grupos con contador distinto al real
SELECT g.id, g."occupiedCount",
       count(e.id) FILTER (WHERE e.status IN ('PREINSCRITO','MATRICULADO')) AS real
FROM groups g
LEFT JOIN enrollments e ON e."groupId" = g.id
GROUP BY g.id
HAVING g."occupiedCount" <> count(e.id) FILTER (WHERE e.status IN ('PREINSCRITO','MATRICULADO'));
```

Corregir con el caso de uso de reconciliación (auditado), no con SQL manual.

## Migración fallida

1. No editar migraciones aplicadas.
2. Revisar `_prisma_migrations`.
3. Restaurar backup si es necesario.
4. Crear migración correctiva.

## Rotación de secretos

1. Generar nuevos valores.
2. Desplegar con doble aceptación si aplica.
3. Invalidar sesiones si se rota la firma.
4. Verificar login.
