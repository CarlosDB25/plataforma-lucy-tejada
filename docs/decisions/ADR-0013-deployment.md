# ADR-0013 — Despliegue PaaS con PostgreSQL administrado

- **Estado:** propuesto
- **Fecha:** 2026-11-30

## Contexto

El centro no tiene un equipo de infraestructura dedicado. Se requiere disponibilidad 99,9 %, RTO
≤ 4 h y RPO ≤ 24 h sin operar servidores propios.

## Decisión

Desplegar web y API en un **PaaS** (contenedores) y usar **PostgreSQL administrado** con backups
automáticos y point-in-time recovery. El worker corre como proceso/contenedor separado.

## Consecuencias

- Menos carga operativa.
- Backups y réplica gestionados.
- Coste recurrente predecible.
- Dependencia del proveedor; mitigada por contenedores estándar y Postgres estándar.
- Pendiente: elegir proveedor y región (cercana a Colombia).
