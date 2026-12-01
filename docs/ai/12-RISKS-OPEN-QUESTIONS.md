# 12 — Riesgos y preguntas abiertas

## Riesgos

| ID | Riesgo | Impacto | Mitigación |
| -- | ------ | ------- | ---------- |
| R-01 | Sobrecupo por concurrencia | Alto | `FOR UPDATE`, índice único, test de concurrencia |
| R-02 | Duplicidad por reintentos | Alto | Idempotencia + unique |
| R-03 | Reglas de negocio inconsistentes entre documentos | Medio | ADRs y preguntas abiertas |
| R-04 | Datos de menores mal tratados | Alto | Consentimiento, RBAC, auditoría, minimización |
| R-05 | Correo no confiable | Medio | Outbox con reintentos y backoff |
| R-06 | Baja adopción por UI compleja | Medio | Mobile first, formularios por pasos |
| R-07 | Escala cualitativa no aprobada | Medio | Configurable; sin promedio por defecto |
| R-08 | Dependencia de un solo proveedor | Bajo | Contenedores, Postgres estándar |
| R-09 | Falta de backups probados | Alto | Pruebas de restauración |
| R-10 | Deuda por MVP acelerado | Medio | Tests de dominio, ADRs, revisión |

## Decisiones cerradas

Ver `docs/product/OPEN-QUESTIONS.md` para el detalle. Resumen:

- Confirmación de matrícula automática y configurable.
- Escala cualitativa de 4 niveles: Bajo rendimiento, En proceso, Adecuado, Destacado.
- Un estudiante puede estar en programas distintos en el mismo periodo.
- Sin documentos obligatorios ni pagos en el MVP.
- Sin transferencia automática de cuenta al cumplir 18.
- Alcaldía fuera del MVP (CSV opcional).
- Solo notificaciones por correo.
- Se impide choque de horario docente.
- Matrícula permitida fuera de la ventana del periodo; control por estado de grupo y cupo.
- Reingreso mediante nueva matrícula.
- Reportes del MVP: cupos/ocupación y asistencia.
- Textos legales con revisión jurídica del centro.

## Pendiente institucional

- **P-01** Plazo de conservación por tipo de dato (legal).
- **P-02** Aprobación final de aviso de privacidad y términos (jurídica).
- **P-03** Proveedor de correo de producción.
- **P-04** Proveedor PaaS y región.

Ninguno bloquea el desarrollo; P-01 y P-02 bloquean la puesta en producción.

## Decisiones tomadas por defecto (confirmar)

- Stack y monorepo.
- Outbox en PostgreSQL.
- Cookies para sesión.
- MFA TOTP.
- Ventana de asistencia 7 días / motivo 48 h.
- Auditoría append-only.
- UI en español, código en inglés.
