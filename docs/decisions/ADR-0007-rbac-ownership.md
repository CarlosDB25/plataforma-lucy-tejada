# ADR-0007 — RBAC con verificación de titularidad

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Un control basado solo en roles permite que un estudiante autenticado consulte datos de otro
cambiando un ID (IDOR). Los datos son de menores y están regulados.

## Decisión

Combinar **RBAC** (roles y permisos) con **verificación de titularidad** en el servidor para cada
recurso. El guard valida rol/permiso; el servicio valida que el recurso pertenezca al actor o a su
representado.

## Consecuencias

- Defensa en profundidad.
- Los servicios necesitan el contexto del actor.
- Se prueban accesos cruzados en integración.
- Los accesos denegados se auditan.
