# 00 — Empieza aquí

Bienvenido/a al repositorio de la **Plataforma de Gestión del Centro Cultural Lucy Tejada**.

## Orden de lectura

1. `README.md` (raíz): qué es el proyecto, estado real y cómo ejecutarlo.
2. Este archivo: ruta de lectura y reglas de convivencia.
3. `01-CONTEXT.md`: negocio, actores y objetivos.
4. `02-ARCHITECTURE.md`: contenedores, capas y flujos.
5. `03-DOMAIN-MODEL.md`: entidades y relaciones.
6. `04-BUSINESS-RULES.md`: reglas que no se pueden romper.
7. `05-SECURITY.md`, `06-API-CONVENTIONS.md`, `07-UI-CONVENTIONS.md`.
8. `08-TESTING.md`, `09-DEV-WORKFLOW.md`.
9. `10-MVP-ROADMAP.md`, `11-ACCEPTANCE.md`, `12-RISKS-OPEN-QUESTIONS.md`, `13-GLOSSARY.md`.

## Antes de escribir código

- Ejecuta `npm run test:domain` para confirmar que el dominio está sano.
- Revisa `docs/tasks/` y elige la fase activa.
- Identifica si tu cambio toca el dominio; si sí, empieza por el test.

## Estado resumido

- Dominio de matrícula, asistencia, evaluación y programación académica: **implementado y probado**
  (57 tests).
- Contratos, esquema Prisma, semilla, API, worker y web: **implementados**.
- Fases MVP-00 a MVP-07: **completas**, incluida la exportación CSV auditada de reportes (ver
  `README.md` §2 y `docs/tasks/`).
- Verificación real: `npm run typecheck`, `npm run build`, `npm test`,
  `npm run test:e2e` (concurrencia contra Postgres) y `node scripts/smoke-e2e.cjs`
  (69 comprobaciones) contra Postgres y Mailpit locales.
- MVP-08 (endurecimiento, e2e en CI, despliegue): **pendiente**.

## Reglas de convivencia entre agentes

- Un agente, un área. No edites archivos de otra fase sin coordinación.
- Si dos agentes necesitan el mismo contrato, el dueño es `packages/contracts`; avisa en el task.
- No reescribas ADRs aceptados; agrega uno nuevo que los reemplace.
- Deja el repositorio en verde: si no puedes terminar, documenta el estado en el task.
