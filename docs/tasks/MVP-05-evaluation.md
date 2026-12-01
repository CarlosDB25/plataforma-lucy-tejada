# MVP-05 — Evaluación cualitativa

- **Estado:** ⛔ pendiente
- **Depende de:** MVP-04
- **Bloquea a:** MVP-06

## Objetivo

Permitir que el educador evalúe por indicadores y escala cualitativa, con historial y publicación.

## Alcance

- Administración de escalas, niveles e indicadores (admin).
- `POST /evaluations`, `PATCH /evaluations/:id`, `POST /evaluations/publish`.
- Historial de cambios.
- Vista de evaluación para estudiante/acudiente.
- Pantalla de evaluación del docente.

## Archivos a crear

```
apps/api/src/modules/evaluation/
  evaluation.module.ts
  evaluation.controller.ts
  evaluation.service.ts
apps/web/src/app/(educator)/docente/grupos/[groupId]/evaluacion/page.tsx
apps/web/src/app/(student)/mi-cuenta/evaluaciones/page.tsx
```

## Criterios de aceptación

- [ ] Educador evalúa solo sus grupos.
- [ ] Rechaza indicador inactivo o de otro programa.
- [ ] Rechaza nivel de otra escala.
- [ ] Publicar cambia estado.
- [ ] Editar publicado exige motivo y deja historial.
- [ ] No se muestra promedio sin equivalencias.
- [ ] Estudiante ve etiquetas y comentarios, no notas inventadas.

## Notas

- Usar `validateEvaluation`, `publishEvaluation`, `updateEvaluation`.
- Ver ADR-0011.
