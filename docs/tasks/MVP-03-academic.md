# MVP-03 — Grupos, docentes y consulta académica

- **Estado:** 🚧 parcial (consulta académica lista; CRUD administrativo de periodos/grupos pendiente)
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
- Validación de solapamiento de horarios (Q-13).

## Archivos

```
apps/api/src/modules/academic/
apps/api/src/modules/catalog/
apps/web/src/app/(student)/mi-cuenta/page.tsx
apps/web/src/app/(admin)/admin/page.tsx
```

## Criterios de aceptación

- [ ] Admin crea periodo con ventana de matrícula.
- [ ] Admin crea grupo con capacidad y horario.
- [ ] No se asigna educador con choque de horario (si se confirma Q-13).
- [x] Estudiante ve matrícula, grupo, docente, salón y horario.
- [x] Acudiente ve a sus representados.
- [x] Un estudiante no ve datos de otro.

## Notas

- Titularidad obligatoria: `studentIdsFor` resuelve los estudiantes del usuario (o sus
  representados) y la consulta administrativa exige `students:read`.
- La estructura académica (periodos, grupos, horarios, educadores) se carga por semilla; falta el
  CRUD administrativo.
- No permitir bajar capacidad por debajo de ocupados (invariante SQL ya presente).
