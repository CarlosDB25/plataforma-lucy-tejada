# 05 — Seguridad y privacidad

## Modelo de amenazas (resumen)

| Amenaza | Control |
| ------- | ------- |
| Robo de credenciales | Argon2id, bloqueo, MFA, detección de sesión |
| Escalada de privilegios | RBAC + titularidad en servidor |
| IDOR (acceder a datos ajenos) | Verificación de pertenencia por recurso |
| Fuerza bruta | 5 intentos / 15 min, rate limiting |
| Secuestro de sesión | Cookies HttpOnly/Secure/SameSite, refresh rotation |
| Inyección | Prisma parametrizado, validación Zod |
| XSS | Escape de React, CSP, sin `dangerouslySetInnerHTML` |
| CSRF | SameSite=Lax, token en mutaciones sensibles |
| Fuga en logs | Redacción de secretos y PII |
| Manipulación de auditoría | Tabla append-only con trigger |
| Sobrecupo por concurrencia | `SELECT FOR UPDATE` + índice único parcial |

## Autenticación

- **Hash**: Argon2id (`memoryCost` ≥ 19456 KiB, `timeCost` ≥ 2, `parallelism` 1; ajustar al
  hardware).
- **Access token**: JWT firmado, TTL 15 min, claims mínimos (`sub`, `roles`, `sessionId`).
- **Refresh token**: opaco, rotativo, hash en `auth_sessions`, TTL 7 días.
- **Sesión**: expira por inactividad a los 30 min; se actualiza `lastActivityAt`.
- **MFA**: TOTP de 6 dígitos, ventana ±1; códigos de recuperación hasheados.
- **Bloqueo**: 5 fallos → 15 min; contador se reinicia al éxito.
- **Cambio obligatorio**: `mustChangePassword` en el primer ingreso y tras reset.

## Autorización

- Roles: `STUDENT`, `GUARDIAN`, `EDUCATOR`, `ADMIN`.
- Permisos granulares (`enrollments:manage`, `attendance:write`, etc.).
- Guard de roles + guard de permisos + verificación de titularidad en el servicio.
- **Regla**: nunca confiar en el cliente para decidir acceso.

## Protección de datos (Ley 1581 de 2012)

- Aviso de privacidad y términos **antes** del registro.
- Consentimiento explícito, versionado y con evidencia (fecha, IP, user agent).
- Menores: autorización del acudiente.
- Derechos: acceso, rectificación, supresión, revocación; plazos 10/15 días hábiles.
- Minimización: solo los datos necesarios.
- Conservación: definir por tipo (pregunta abierta).
- Cifrado en tránsito (TLS) y de secretos en reposo (MFA, credenciales temporales).

## Auditoría

Se registra:

- Login exitoso y fallido.
- Cambios de contraseña y MFA.
- Mutaciones de negocio (matrícula, retiro, asistencia, evaluación, usuarios).
- Accesos denegados.
- Lecturas sensibles y exportaciones.

No se registra:

- Contraseñas, tokens, códigos TOTP.
- PII innecesaria; solo IDs y campos mínimos.

La tabla `audit_events` es append-only (trigger en SQL). Retención mínima sugerida: 2 años
(confirmar).

## Cabeceras y transporte

- Helmet con CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
- CORS restringido al origen de la web.
- TLS obligatorio en producción; redirección HTTP→HTTPS.
- Cookies `Secure` en producción.

## Secretos

- `.env` fuera del repo.
- Rotación de `JWT_*` y `APP_ENCRYPTION_KEY`.
- Nunca imprimir secretos en logs ni en respuestas de error.

## Checklist antes de producción

- [ ] Cambiar credenciales demo.
- [ ] Configurar MFA para administrativos.
- [ ] Revisar aviso de privacidad con el centro.
- [ ] Definir retención y borrado.
- [ ] Configurar backups y probar restauración.
- [ ] Revisar permisos de base de datos (mínimo privilegio).
- [ ] Activar rate limiting y monitoreo.
- [ ] Prueba de penetración básica.
