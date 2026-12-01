# ADR-0001 — Monorepo con npm workspaces

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

El proyecto tiene web, API, worker, dominio y contratos que evolucionan juntos. Se necesita
compartir tipos y evitar publicar paquetes internos. El entorno de desarrollo solo tiene npm
(corepack/pnpm no están instalados).

## Decisión

Usar un monorepo con **npm workspaces**. Los paquetes internos se referencian como `@lucy/*` y
TypeScript resuelve sus fuentes vía `paths`.

## Consecuencias

- Ventaja: cero fricción en el entorno actual; un solo `npm install`.
- Ventaja: cambios atómicos entre web, API y dominio.
- Desventaja: sin hoisting tan eficiente como pnpm; CI algo más lento.
- Mitigación: si se adopta pnpm/turborepo más adelante, la estructura de paquetes no cambia.
- Se descarta Turborepo por ahora para reducir dependencias; se puede añadir después.
