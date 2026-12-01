# 08 — Pruebas

## Pirámide

```
        e2e (Playwright)        pocas, flujos críticos
      integración (API+DB)      endpoints y transacciones
    unitarias de dominio        muchas, rápidas, sin IO
```

## Dominio (prioridad)

- Ubicación: `packages/domain/src/**/*.test.ts`.
- Runner: `node --test` (sin dependencias).
- Comando: `npm run test:domain`.
- Cubre: matrícula, asistencia, evaluación, errores y bordes.

### Qué probar siempre

- Camino feliz.
- Límites (último cupo, cupo lleno, contador en cero).
- Duplicados e idempotencia.
- Coherencia entre entidades (programa/periodo/grupo).
- Ventanas temporales (inyectar `now`).
- Permisos de dominio (educador no asignado).

## Integración (API + Postgres)

- Ubicación: `apps/api/test/`.
- Runner: Jest + Supertest; Postgres real (Testcontainers o servicio CI).
- Cubre: transacción de matrícula bajo concurrencia, idempotencia, RBAC, auditoría, outbox.
- Caso obligatorio: dos requests simultáneos al último cupo → uno gana, otro recibe `GROUP_FULL`.

## e2e (navegador)

- Ubicación: `apps/web/tests/e2e/`.
- Runner: Playwright.
- Flujos: inscripción de menor con acudiente, login, consulta de matrícula, registro de
  asistencia, evaluación.

## Cobertura

- Objetivo: ≥ 70 % en `packages/domain` y servicios críticos.
- No perseguir cobertura en DTOs/plantillas.

## Datos de prueba

- Factories en `packages/testing/`.
- Nunca datos personales reales.
- Semilla reproducible (`prisma/seed.ts`).

## Convenciones

- Un `describe` por regla; nombres en español o inglés claro.
- `assert` estricto.
- Sin dependencia de hora real: inyectar `now`.
- Sin orden entre tests.

## CI

`.github/workflows/ci.yml` ejecuta: install, generate, typecheck, test, build.

## Checklist de PR

- [ ] Tests nuevos/actualizados.
- [ ] `npm run test:domain` verde.
- [ ] `npm run typecheck` verde (si hay dependencias).
- [ ] Sin tests deshabilitados sin justificación.
