# Arquitectura — notas y diagramas

Documento vivo. Los diagramas detallados están en `docs/ai/02-ARCHITECTURE.md`.

## Contexto (C4 nivel 1)

```
[Estudiante/Acudiente] ─┐
[Educador]              ├──► [Plataforma Lucy Tejada] ──► [Correo]
[Administración]        ─┘            │
                                      ▼
                              [PostgreSQL]
```

## Contenedores (C4 nivel 2)

- Web (Next.js): UI.
- API (NestJS): negocio.
- Worker: outbox.
- PostgreSQL: datos.
- SMTP: correo.

## Despliegue previsto

```
[CDN/Edge] → [Web PaaS]
                │
                ▼
           [API PaaS] ──► [Postgres administrado]
                │
                ▼
           [Worker]
```

## Decisiones pendientes

- Proveedor PaaS y región.
- CDN para estáticos.
- Observabilidad (Sentry/OTel).
- Gestor de secretos.
