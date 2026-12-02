# MVP-03 — Grupos, docentes y consulta académica

- **Estado:** ✅ implementado (escalas e indicadores siguen por semilla)
- **Depende de:** MVP-02
- **Bloquea a:** MVP-04

## Objetivo

Administrar la estructura académica y permitir que estudiante/acudiente consulte su información.

## Alcance

- CRUD de programas y periodos (admin).
- CRUD de grupos, horarios y capacidad (admin).
- Asignación de educador a grupo.
- `GET /academic/me`.
- Pantalla "Mi cuenta" (estudiante/acudiente).
- Validación de solapamiento de horarios (D-09).

## Archivos

```
apps/api/src/modules/structure/
apps/api/src/modules/academic/
apps/web/src/components/admin/StructurePanel.tsx
apps/web/src/app/(student)/mi-cuenta/page.tsx
apps/web/src/app/(admin)/admin/page.tsx
```

## Criterios de aceptación

- [x] Admin crea periodo con ventana de matrícula.
- [x] Admin crea grupo con capacidad y horario.
- [x] No se asigna educador con choque de horario (D-09).
- [x] Estudiante ve matrícula, grupo, docente, salón y horario.
- [x] Acudiente ve a sus representados.
- [x] Un estudiante no ve datos de otro.
- [x] No se reduce el cupo por debajo de la ocupación.

## Notas

- Titularidad obligatoria: `studentIdsFor` resuelve los estudiantes del usuario (o sus
  representados) y la consulta administrativa exige `students:read`.
- La estructura académica se administra en la pestaña «Estructura» de `/admin`
  (`apps/api/src/modules/structure/`). Escalas e indicadores de evaluación siguen por semilla.
- Reglas en `packages/domain/src/scheduling/`: capacidad vs. ocupación, rango de fechas,
  horarios válidos y choque de educador.
- Decisión D-14: un grupo solo puede abrirse si el periodo está en `ENROLLMENT_OPEN`,
  `ENROLLMENT_CLOSED` o `ACTIVE`; las fechas siguen siendo informativas (D-10).
- Decisión D-15: el choque de horario del educador se evalúa contra grupos vigentes de periodos no
  finalizados/archivados, sin comparar fechas de periodo (conservador, pendiente de confirmación).
- Decisión D-16: las transiciones de estado de periodo no están restringidas en el MVP; queda
  pendiente definir la máquina de estados con la administración.
- El invariante SQL `groups_capacity_check` sigue siendo la última defensa; la API lo mapea a
  `CAPACITY_BELOW_OCCUPANCY`.
