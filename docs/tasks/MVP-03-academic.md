# MVP-03 — Grupos, docentes y consulta académica

- **Estado:** ⛔ pendiente
- **Depende de:** MVP-02
- **Bloquea a:** MVP-04

## Objetivo

Administrar la estructura académica y permitir que estudiante/acudiente consulte su información.

## Alcance

- CRUD de programas y periodos (admin).
- CRUD de grupos, horarios y capacidad (admin).
- Asignación de educador a grupo.
- `GET /me/academic-summary`.
- Pantalla "Mi cuenta" (estudiante/acudiente).
- Validación de solapamiento de horarios (Q-13).

## Archivos a crear

```
apps/api/src/modules/academic/
apps/api/src/modules/me/
apps/web/src/app/(student)/mi-cuenta/page.tsx
apps/web/src/app/(admin)/admin/programas/page.tsx
apps/web/src/app/(admin)/admin/periodos/page.tsx
apps/web/src/app/(admin)/admin/grupos/page.tsx
```

## Criterios de aceptación

- [ ] Admin crea periodo con ventana de matrícula.
- [ ] Admin crea grupo con capacidad y horario.
- [ ] No se asigna educador con choque de horario (si se confirma Q-13).
- [ ] Estudiante ve matrícula, grupo, docente, salón y horario.
- [ ] Acudiente ve a sus representados.
- [ ] Un estudiante no ve datos de otro.

## Notas

- Titularidad obligatoria.
- No permitir bajar capacidad por debajo de ocupados.
