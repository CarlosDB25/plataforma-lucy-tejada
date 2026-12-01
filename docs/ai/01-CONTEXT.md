# 01 — Contexto del negocio

## La institución

El **Centro Cultural Lucy Tejada** es una institución cultural de Pereira (Risaralda, Colombia) que
ofrece formación artística a niños, niñas, adolescentes y adultos. Hoy gestiona inscripciones,
cupos, asistencia y evaluación con herramientas dispersas (hojas de cálculo, correo, papel), lo que
genera sobrecupos, pérdida de información y poca trazabilidad.

## Problema

- Inscripción manual y presencial, con filas y errores de digitación.
- Cupos controlados en hojas de cálculo, propensos a sobreasignación.
- Asistencia y evaluación en formatos físicos, difíciles de consolidar.
- Sin historial auditable de cambios.
- Datos personales de menores tratados sin controles formales.

## Objetivos (ON)

| Código | Objetivo |
| ------ | -------- |
| ON-1 | Digitalizar la inscripción y la matrícula |
| ON-2 | Garantizar el control de cupos sin sobreasignación |
| ON-3 | Asignar grupos y docentes de forma trazable |
| ON-4 | Permitir consulta de información académica por estudiante/acudiente |
| ON-5 | Registrar asistencia con historial |
| ON-6 | Registrar evaluación cualitativa configurable |
| ON-7 | Gestionar usuarios y roles con mínimo privilegio |
| ON-8 | Auditar accesos y cambios |
| ON-9 | Cumplir la normativa de protección de datos |

## Actores

| Actor | Necesita |
| ----- | -------- |
| Estudiante (adulto) | Inscribirse, ver matrícula, grupo, docente, horario, asistencia y evaluación |
| Acudiente | Gestionar la cuenta del menor, autorizar tratamiento, consultar información |
| Educador | Ver sus grupos, pasar lista, evaluar cualitativamente |
| Administrativo | Programas, periodos, grupos, cupos, matrículas, usuarios, auditoría, solicitudes |
| Sistema | Notificar por correo, auditar, procesar outbox, bloquear cuentas |

## Programas formativos (7)

1. Laboratorio de Artes Visuales
2. Danza
3. Teatro
4. Cuerdas Pulsadas
5. Cuerdas Sinfónicas
6. Banda Músico Marcial
7. Coros

## Restricciones de negocio

- Los cupos son finitos y por grupo.
- Un estudiante no puede tener dos matrículas activas en el mismo programa y periodo.
- Los menores de edad requieren acudiente y autorización expresa.
- La evaluación es cualitativa; no hay nota numérica sin aprobación del centro.
- La información personal es sensible y está regulada por la Ley 1581 de 2012.

## Fuera de alcance del MVP

Reportes/dashboards avanzados, integración automática con la Alcaldía, SMS/WhatsApp, app móvil
nativa, gestión documental avanzada.
