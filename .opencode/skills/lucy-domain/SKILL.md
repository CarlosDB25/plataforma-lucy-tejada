---
name: lucy-domain
description: Implementar o modificar reglas de negocio en packages/domain con pruebas. Úsalo cuando la tarea toque matrícula, asistencia, evaluación o cualquier invariante del dominio.
---

# Skill: dominio Lucy Tejada

## Cuándo usar

- Agregar o cambiar una regla de negocio.
- Corregir un bug de cupo, duplicado, ventana de asistencia o evaluación.
- Añadir un nuevo `DomainError`.

## Reglas

1. El dominio es **puro**: sin Prisma, sin NestJS, sin HTTP.
2. Inyecta `now`; nunca uses `Date.now()` dentro de una regla.
3. Devuelve `Result<T, DomainError>` (`ok`/`err`).
4. Usa snapshots (`types.ts`) y no entidades de Prisma.
5. Cada regla nueva necesita test en el mismo directorio.

## Pasos

1. Lee `docs/ai/04-BUSINESS-RULES.md`.
2. Abre `packages/domain/src/<área>/`.
3. Si falta un código de error, agrégalo en `shared/domain-error.ts` y en
   `packages/contracts/src/index.ts` (`ApiErrorCodeSchema`).
4. Implementa en `rules.ts`.
5. Escribe casos: feliz, límite, duplicado, coherencia, permiso.
6. Ejecuta `npm run test:domain`.
7. Actualiza `docs/ai/04-BUSINESS-RULES.md` si cambió una regla.

## Comandos

```bash
npm run test:domain
npm run test -w @lucy/domain
```

## Errores comunes

- Olvidar actualizar `occupiedCount` al retirar.
- Permitir duplicado porque se filtró mal por estado.
- Usar la hora real en tests (no determinista).
- Reimplementar la regla en la API.
