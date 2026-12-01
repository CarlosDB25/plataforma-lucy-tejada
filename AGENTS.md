# AGENTS.md — Guía para agentes de IA

Este archivo es el punto de entrada para cualquier agente (humano o IA) que trabaje en el
repositorio. Léelo completo antes de escribir código.

## 1. Contexto en 30 segundos

- Proyecto: plataforma de gestión del **Centro Cultural Lucy Tejada** (Pereira, Colombia).
- Stack: monorepo npm workspaces; Next.js 15 (web), NestJS + Fastify + Prisma (API), PostgreSQL 16,
  worker de outbox.
- El **dominio** vive en `packages/domain` y ya tiene reglas probadas de matrícula, asistencia y
  evaluación. No dupliques esas reglas en la API.
- La documentación operativa está en `docs/ai/`. Las decisiones en `docs/decisions/`.
- El estado real (hecho / en progreso / pendiente) está en `README.md` §2.

## 2. Reglas de oro

1. **No inventes reglas de negocio.** Si falta una, regístrala en
   `docs/product/OPEN-QUESTIONS.md` y detente.
2. **La API no contiene reglas de negocio.** Orquesta: carga snapshots, llama al dominio, persiste,
   audita, publica outbox.
3. **Toda mutación relevante se audita** y, si notifica, escribe outbox en la misma transacción.
4. **Nunca commitees secretos.** Usa `.env` (ignorado) y `.env.example` (plantilla).
5. **UI en español, código en inglés.** Nombres de archivos y símbolos en inglés.
6. **No borres trabajo ajeno.** Si un archivo no encaja, investiga su origen antes de tocarlo.
7. **Ejecuta las pruebas del dominio** antes y después de cambiar reglas:
   `npm run test:domain`.
8. **Un cambio, una intención.** No mezcles refactors grandes con features.

## 3. Mapa del repositorio

| Ruta | Qué contiene | ¿Puedo tocarlo? |
| ---- | ------------ | --------------- |
| `packages/domain/` | Reglas puras + tests | Sí, con tests |
| `packages/contracts/` | Esquemas Zod | Sí, coordinando web/API |
| `apps/api/` | API NestJS, Prisma, migraciones | Sí |
| `apps/web/` | Next.js, UI | Sí |
| `apps/worker/` | Procesador de outbox | Sí |
| `docs/ai/` | Contexto para agentes | Sí, mantener actualizado |
| `docs/decisions/` | ADRs | Solo agregar, no reescribir historia |
| `docs/tasks/` | Especificaciones por fase | Sí, marcar avance |
| `Docs/` | PDFs fuente | **No modificar** |

## 4. Flujo de trabajo recomendado

1. Lee `docs/ai/00-START-HERE.md` y el task de la fase activa en `docs/tasks/`.
2. Verifica el estado real con `git status` (si hay git) y `README.md` §2.
3. Implementa la rebanada vertical más pequeña que aporte valor.
4. Escribe/actualiza pruebas.
5. Ejecuta `npm run test:domain` y, si aplica, `npm run typecheck`.
6. Actualiza `README.md` §2 y el task correspondiente.
7. Si tomaste una decisión de arquitectura, crea un ADR.

## 5. Dónde va cada cosa

- **Regla de negocio nueva** → `packages/domain/<área>/rules.ts` + test.
- **Endpoint nuevo** → `apps/api/src/modules/<área>/` + contrato en `packages/contracts`.
- **Pantalla nueva** → `apps/web/src/app/<grupo>/<ruta>/page.tsx`.
- **Evento de notificación** → tabla outbox + handler en `apps/worker`.
- **Permiso nuevo** → `apps/api/prisma/seed.ts` + chequeo en el guard.
- **Decisión de arquitectura** → `docs/decisions/ADR-XXXX-*.md`.
- **Duda de negocio** → `docs/product/OPEN-QUESTIONS.md`.

## 6. Convenciones técnicas

- TypeScript estricto; sin `any` implícito.
- Dominio: funciones puras, `Result<T, DomainError>`, sin `Date.now()` oculto (inyectar `now`).
- API: DTOs validados con Zod/class-validator; errores mapeados a códigos estables.
- Base de datos: migraciones versionadas; los invariantes SQL viven en `prisma/sql/`.
- Web: Server Components por defecto; `'use client'` solo cuando haga falta.
- Accesibilidad: WCAG 2.1 AA, foco visible, etiquetas, contraste.

## 7. Comandos útiles

```bash
npm run test:domain      # tests de dominio (sin dependencias)
npm test                 # todas las suites
npm run typecheck        # TypeScript en todos los workspaces
npm run dev              # API + web
npm run db:generate      # cliente Prisma
npm run db:migrate       # migraciones
npm run db:seed          # datos demo
```

## 8. Definición de "terminado"

- [ ] La regla está en el dominio y tiene pruebas.
- [ ] El endpoint valida entrada y mapea errores.
- [ ] La mutación audita y (si aplica) escribe outbox en la misma transacción.
- [ ] La UI muestra estados de carga, error y éxito en español.
- [ ] `npm run test:domain` pasa.
- [ ] `README.md` §2 y el task reflejan el avance.
- [ ] No hay secretos ni datos personales reales en el repo.

## 9. Contacto y fuentes

- Fuente de verdad funcional: PDFs en `Docs/`.
- Texto extraído para consulta: `/tmp/opencode/lucy/*.txt` (puede no persistir).
- Si hay contradicción entre documentos, prevalece la Especificación Arquitectónica y se registra
  la tensión en `docs/product/OPEN-QUESTIONS.md`.
