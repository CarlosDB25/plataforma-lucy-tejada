# Runbook — Incidentes

## Severidades

| Sev | Ejemplo | Respuesta |
| --- | ------- | --------- |
| S1 | Plataforma caída, fuga de datos | Inmediata, todo el equipo |
| S2 | Matrícula fallando, correos caídos | < 1 h |
| S3 | Función degradada | < 1 día |
| S4 | Cosmético | Planificado |

## Fuga de datos personales

1. Contener: revocar sesiones, rotar secretos, aislar el servicio.
2. Evaluar alcance (qué datos, cuántos titulares).
3. Notificar al responsable de protección de datos del centro.
4. Documentar línea de tiempo y evidencia.
5. Cumplir deber de reporte ante la SIC si aplica.
6. Postmortem y acciones.

## Caída de la API

1. Verificar health y logs.
2. Revisar base de datos y conexiones.
3. Reiniciar el servicio si es seguro.
4. Comunicar estado a los usuarios.
5. Postmortem.

## Correos no enviados

1. Revisar `outbox_events` y `notification_logs`.
2. Verificar SMTP y credenciales.
3. Reintentar eventos `DEAD` tras corregir.
4. Confirmar entrega.

## Sobrecupo detectado

1. Identificar grupos afectados (query en OPERATIONS).
2. No borrar matrículas.
3. Contactar a los afectados.
4. Reconciliar contador con auditoría.
5. Postmortem y test de regresión.

## Comunicación

- Canal único con el centro.
- Actualizaciones cada 30 min en S1/S2.
- Sin datos personales en canales públicos.
