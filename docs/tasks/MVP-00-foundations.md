# MVP-00 — Fundaciones

- **Estado:** ✅ completado
- **Depende de:** —
- **Bloquea a:** todas las fases

## Objetivo

Dejar el repositorio listo para construir: estructura, documentación, dominio probado y esqueletos.

## Entregables

- [x] Monorepo npm workspaces, TypeScript, Prettier, EditorConfig, `.gitignore`.
- [x] `README.md`, `AGENTS.md`, `docs/ai/*`, ADRs, skills, tasks.
- [x] `packages/domain` con matrícula, asistencia y evaluación + tests.
- [x] `packages/contracts` con Zod.
- [x] `apps/api` esqueleto (salud, auditoría, Prisma).
- [x] `apps/web` esqueleto (público, login, inscripción).
- [x] `apps/api/prisma/schema.prisma`, seed, invariantes SQL.
- [x] `docker-compose.yml`, `.env.example`, CI.

## Verificación

```bash
npm run test:domain   # debe pasar
```

## Pendiente dentro de la fase

- Ejecutar `npm install` y compilar API/web (no hecho en este entorno).

## Archivos clave

`package.json`, `tsconfig.base.json`, `packages/domain/`, `packages/contracts/`,
`apps/api/prisma/`, `docs/`.
