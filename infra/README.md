# Infraestructura

## Desarrollo local

`docker-compose.yml` en la raíz levanta:

- **PostgreSQL 16** en `localhost:5432` (usuario/clave/base: `lucy`).
- **Mailpit** en `localhost:1025` (SMTP) y `localhost:8025` (UI).

```bash
docker compose up -d
docker compose ps
docker compose logs -f postgres
```

## Producción (propuesta)

- Web y API en PaaS con contenedores.
- PostgreSQL administrado con backups automáticos y PITR.
- Worker como proceso separado.
- Secretos en el gestor del proveedor.
- TLS terminado en el proveedor.

Ver ADR-0013.

## Variables críticas

| Variable | Uso |
| -------- | --- |
| `DATABASE_URL` | Conexión Postgres |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Firma de tokens |
| `APP_ENCRYPTION_KEY` | Cifrado de secretos |
| `SMTP_*` | Correo |
| `CORS_ORIGIN` | Origen permitido |
| `COOKIE_SECURE` | Cookies seguras |

## Respaldos

- Frecuencia: diaria + PITR.
- Retención: según política del centro.
- Prueba de restauración: trimestral (mínimo).
- RPO ≤ 24 h, RTO ≤ 4 h.

## Migraciones

```bash
npx prisma migrate deploy
```

> Los invariantes SQL ya viven en la migración `20260101000100_invariants`.
