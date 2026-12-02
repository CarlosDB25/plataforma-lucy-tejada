# MVP-05 — Evaluación cualitativa

- **Estado:** ✅ implementado (administración de escalas por semilla)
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

## Archivos

```
apps/api/src/modules/educator/
apps/web/src/app/(educator)/docente/page.tsx
apps/web/src/app/(student)/mi-cuenta/page.tsx
```

## Criterios de aceptación

- [x] Educador evalúa solo sus grupos.
- [x] Rechaza indicador inactivo o de otro programa.
- [x] Rechaza nivel de otra escala.
- [x] Publicar cambia estado.
- [x] Editar publicado exige motivo y deja historial.
- [x] No se muestra promedio sin equivalencias.
- [x] Estudiante ve etiquetas y comentarios, no notas inventadas.

## Notas

- Se usan `validateEvaluation`, `publishEvaluation` y `updateEvaluation` del dominio.
- La escala y los indicadores se cargan por semilla; falta su administración desde la interfaz.
- Ver ADR-0011.
