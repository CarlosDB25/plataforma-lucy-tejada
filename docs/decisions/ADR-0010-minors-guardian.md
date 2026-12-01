# ADR-0010 — Menores de edad y acudiente

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

La mayoría de estudiantes son menores. La ley exige autorización del representante legal y el
centro necesita un contacto operativo.

## Decisión

- Para menores, el **acudiente** es la identidad operativa: recibe credenciales y notificaciones y
  autoriza el tratamiento.
- Se guarda el vínculo `StudentGuardian` con parentesco, vigencia y consentimiento.
- **No** hay transferencia automática de la cuenta al cumplir 18; requiere proceso administrativo.
- El estudiante adulto gestiona su propia cuenta.

## Consecuencias

- Un acudiente puede tener varios estudiantes.
- Se requiere verificación de la autorización.
- La UI detecta la minoría de edad por fecha de nacimiento.
- La transferencia al cumplir 18 queda como pregunta abierta.
