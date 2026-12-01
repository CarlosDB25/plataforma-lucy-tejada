# ADR-0002 — Next.js + NestJS + PostgreSQL

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Se requiere una web pública accesible, una API con reglas de negocio transaccionales, y una base
relacional con integridad fuerte (cupos, unicidad, auditoría).

## Decisión

- **Web:** Next.js 15 (App Router) + React 19 + Tailwind 4.
- **API:** NestJS 11 sobre Fastify, con Prisma.
- **Base de datos:** PostgreSQL 16.
- **Worker:** proceso Node separado.

## Consecuencias

- Next.js ofrece SSR/SEO para el catálogo público y buen DX.
- NestJS aporta módulos, DI, guards y validación, adecuados para RBAC y auditoría.
- PostgreSQL permite índices únicos parciales, FKs compuestas, `SKIP LOCKED` y triggers.
- Desventaja: dos runtimes y más superficie operativa; se compensa con despliegue PaaS.
