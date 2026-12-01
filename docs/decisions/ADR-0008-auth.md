# ADR-0008 — Argon2id, JWT corto y refresh rotation con TOTP

- **Estado:** aceptado
- **Fecha:** 2026-11-30

## Contexto

Se requiere autenticación robusta para personal administrativo y educadores, y protección de datos
de menores.

## Decisión

- Hash de contraseñas con **Argon2id**.
- **Access token** JWT de 15 min en cookie `HttpOnly`.
- **Refresh token** opaco y rotativo, hasheado en `auth_sessions`, 7 días.
- Expiración por inactividad de 30 min.
- **MFA TOTP** obligatorio para `EDUCATOR` y `ADMIN`.
- Bloqueo tras 5 intentos por 15 min.
- Cambio obligatorio de contraseña temporal.

## Consecuencias

- Sesiones revocables en servidor.
- Robo de refresh detectado por rotación.
- Coste de Argon2id ajustable.
- Se requiere reloj sincronizado para TOTP.
