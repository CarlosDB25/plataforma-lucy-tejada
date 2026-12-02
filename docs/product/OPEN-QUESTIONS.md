# Decisiones de producto y preguntas abiertas

Este archivo registra las decisiones confirmadas por el Centro Cultural Lucy Tejada y las pocas
preguntas que aún dependen de una instancia externa (jurídica o institucional). Las decisiones
cerradas ya están reflejadas en `docs/ai/04-BUSINESS-RULES.md`, en los ADRs y en la semilla.

## Decisiones confirmadas (2026-11-30)

| ID | Pregunta | Decisión |
| -- | -------- | -------- |
| D-01 | ¿Confirmación automática de matrícula? | **Sí, automática configurable.** Se matricula de inmediato; el centro puede activar aprobación manual con `enrollment.autoConfirm = false`. |
| D-02 | ¿Escala cualitativa? | **4 niveles ordinales:** Bajo rendimiento, En proceso, Adecuado, Destacado. Sin promedio numérico mientras no se aprueben equivalencias. |
| D-03 | ¿Dos programas en el mismo periodo? | **Sí.** La unicidad de matrícula activa es por estudiante–programa–periodo. |
| D-04 | ¿Documentos de matrícula? | **Ninguno en el MVP.** Solo datos personales y consentimientos; soportes presenciales fuera del sistema. |
| D-05 | ¿Transferencia de cuenta al cumplir 18? | **No automática.** Proceso administrativo con verificación de identidad. |
| D-06 | ¿Integración con la Alcaldía en Release 1.0? | **No.** Script CSV opcional de importación/exportación, fuera del flujo principal. |
| D-07 | ¿Costo de la formación? | **Gratuita.** No se modelan pagos en el MVP. |
| D-08 | ¿Canales de notificación? | **Solo correo electrónico.** SMS/WhatsApp fuera del MVP. |
| D-09 | ¿Choque de horario de educadores? | **Se valida y se impide** que un educador tenga dos grupos en el mismo horario. |
| D-10 | ¿Matrícula fuera de la ventana del periodo? | **Sí, siempre.** Las fechas del periodo son informativas; el control real es el estado del grupo (`OPEN`) y el cupo. |
| D-11 | ¿Reingreso tras retiro? | **Nueva matrícula** si hay cupo; la anterior queda `RETIRADO`. |
| D-12 | ¿Reportes del MVP? | **Cupos/ocupación y asistencia.** Dashboards avanzados quedan fuera. |
| D-13 | ¿Quién aprueba los textos legales? | **Revisión jurídica del centro** sobre el borrador del equipo técnico. |
| D-14 | ¿En qué periodos se puede abrir un grupo a matrícula? | **Solo si el periodo está en matrícula abierta, matrícula cerrada o activo.** En borrador, finalizado o archivado el grupo queda en borrador. Las fechas del periodo siguen siendo informativas (D-10). Supuesto del equipo técnico, pendiente de confirmación administrativa. |
| D-15 | ¿El choque de horario del educador se evalúa entre periodos con fechas solapadas? | **No se comparan fechas todavía.** Se bloquea si el educador ya tiene un grupo vigente (no cerrado/cancelado) en un periodo no finalizado/archivado que coincide en día y hora. Es conservador: evita dobles asignaciones, pero puede impedir reutilizar el mismo horario en periodos futuros. Pendiente confirmación administrativa. |
| D-16 | ¿Qué transiciones de estado de un periodo son válidas? | **Sin restricción en el MVP.** El panel permite cualquier cambio (`DRAFT` ↔ `ENROLLMENT_OPEN` ↔ … ↔ `ARCHIVED`) y no bloquea archivar un periodo con grupos abiertos. Pendiente definir la máquina de estados con la administración. |

## Pendientes institucionales (no bloquean el desarrollo)

| ID | Pregunta | Estado | Responsable |
| -- | -------- | ------ | ----------- |
| P-01 | Plazo de conservación por tipo de dato | Abierta | Revisión legal del centro |
| P-02 | Aprobación final de aviso de privacidad y términos | Abierta | Revisión jurídica del centro |
| P-03 | Proveedor de correo en producción | Abierta | Administración + técnico |
| P-04 | Proveedor PaaS y región de despliegue | Abierta | Administración + técnico |

> P-01 y P-02 deben resolverse **antes de producción**, no antes de seguir programando.

## Cómo registrar una nueva decisión

1. Agrega una fila a la tabla de decisiones con fecha.
2. Actualiza `docs/ai/04-BUSINESS-RULES.md` y, si cambia arquitectura, crea un ADR.
3. Si la decisión afecta datos existentes, documenta la migración.
