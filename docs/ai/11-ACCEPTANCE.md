# 11 — Criterios de aceptación

## Matrícula

- [ ] Un estudiante puede inscribirse en línea y recibe confirmación.
- [ ] El sistema nunca asigna más estudiantes que la capacidad del grupo.
- [ ] Dos solicitudes simultáneas al último cupo: una es aceptada, la otra recibe `GROUP_FULL`.
- [ ] Un estudiante no puede tener dos matrículas activas en el mismo programa y periodo.
- [ ] El reintento con la misma `idempotencyKey` no duplica la matrícula.
- [ ] El retiro libera el cupo y conserva historial.
- [ ] Menor de edad: exige acudiente y autorización; credenciales al acudiente.
- [ ] La operación es atómica: si falla el correo, la matrícula no queda a medias.

## Asistencia

- [ ] El educador registra asistencia de su grupo.
- [ ] No se registra asistencia de matrículas inactivas o de otro grupo.
- [ ] La edición fuera de la ventana se bloquea.
- [ ] La edición tardía exige motivo y deja historial.
- [ ] El estudiante/acudiente ve su resumen de asistencia.

## Evaluación

- [ ] El educador evalúa con indicadores y escala del programa.
- [ ] No se evalúa con indicador inactivo o de otro programa.
- [ ] Publicar cambia el estado; editar publicado exige motivo.
- [ ] El historial muestra autor, fecha y cambios.
- [ ] No se muestra promedio numérico sin equivalencias aprobadas.

## Seguridad

- [ ] Contraseñas con Argon2id.
- [ ] MFA para educadores y administrativos.
- [ ] Bloqueo tras 5 intentos.
- [ ] Sesión inactiva expira a los 30 min.
- [ ] Un usuario no accede a datos de otro (titularidad).
- [ ] Auditoría de login, mutaciones y accesos denegados.
- [ ] Sin secretos ni PII innecesaria en auditoría/logs.

## Legal

- [ ] Aviso de privacidad y términos visibles antes del registro.
- [ ] Consentimiento versionado con evidencia.
- [ ] Canal para ejercer derechos (acceso, rectificación, supresión, revocación).
- [ ] Datos de menores tratados con autorización del acudiente.

## Operación

- [ ] 200 usuarios concurrentes sin degradación inaceptable.
- [ ] Operaciones críticas < 3–4 s.
- [ ] Disponibilidad 99,9 % en calendario oficial.
- [ ] RTO ≤ 4 h, RPO ≤ 24 h.
- [ ] Backups probados.
- [ ] WCAG 2.1 AA en flujos principales.
- [ ] Cobertura ≥ 70 % en dominio y servicios críticos.

## Entrega

- [ ] CI verde.
- [ ] Documentación actualizada.
- [ ] Credenciales demo cambiadas.
- [ ] Runbook de incidentes.
- [ ] Aprobación del centro.
