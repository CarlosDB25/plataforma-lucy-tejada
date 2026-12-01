# 09 — Flujo de desarrollo

## Preparación

```bash
npm install
cp .env.example .env
docker compose up -d
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Ramas y commits

- `main` estable; `develop` integración; `feat/<área>-<descripción>`.
- Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
- PR pequeño, con descripción y checklist.

## Ciclo de un cambio

1. Elegir task en `docs/tasks/`.
2. Escribir/actualizar test de dominio si aplica.
3. Implementar la rebanada mínima.
4. Ejecutar tests y typecheck.
5. Actualizar documentación y estado.
6. PR.

## Migraciones

- `npx prisma migrate dev --name <nombre>` en desarrollo.
- `prisma migrate deploy` en producción.
- Los invariantes SQL se convierten en migración formal antes de producción.
- Nunca editar una migración ya aplicada; crear una nueva.

## Variables de entorno

- `.env.example` documenta todas.
- Validar al arranque (fallar rápido si falta una crítica).
- Secretos por gestor de secretos en producción.

## Definition of Done

- Regla en dominio + test.
- Endpoint validado y con errores mapeados.
- Auditoría y outbox cuando aplica.
- UI en español con estados.
- Documentación y estado actualizados.
- CI verde.

## Depuración

- Logs estructurados (pino), sin PII ni secretos.
- `requestId` en respuestas de error.
- Swagger para probar endpoints.
- Mailpit para correos en desarrollo.

## Anti-patrones

- Reglas de negocio en controllers.
- `Date.now()` dentro del dominio.
- Consultas sin verificación de titularidad.
- Migraciones editadas.
- Commits gigantes.
- Secretos en el repo.
