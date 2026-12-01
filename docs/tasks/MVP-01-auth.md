# MVP-01 — Identidad, autenticación, RBAC y auditoría

- **Estado:** ✅ implementado (pendiente e2e con Postgres)
- **Depende de:** MVP-00
- **Bloquea a:** MVP-02 … MVP-07

## Objetivo

Permitir que los actores se autentiquen de forma segura y que cada acción respete rol, permiso y
titularidad, con trazabilidad.

## Alcance implementado

- Login con correo/contraseña (Argon2id, `memoryCost` 19 MiB, `timeCost` 2).
- Access token JWT corto + refresh opaco rotativo en cookie `httpOnly`.
- MFA TOTP para `EDUCATOR` y `ADMIN`, con secreto cifrado AES-256-GCM y códigos de recuperación.
- Bloqueo 5 intentos / 15 min (`AUTH_MAX_FAILED_ATTEMPTS`, `AUTH_LOCK_MINUTES`).
- Expiración por inactividad 30 min (`SESSION_INACTIVITY_MINUTES`).
- Cambio obligatorio de contraseña temporal (`mustChangePassword`).
- Recuperación de contraseña por correo vía outbox.
- Guards globales: `JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`, `OwnershipGuard`.
- Auditoría de login exitoso/fallido, MFA, cambio de contraseña y accesos denegados.
- Pantallas: login, MFA, cambio de contraseña, recuperar, restablecer y mi cuenta.

## Archivos

```
apps/api/src/modules/identity/
  identity.module.ts
  auth.controller.ts
  auth.service.ts
  auth.schemas.ts        # Espejo local de @lucy/contracts (ver deuda)
  auth.types.ts
  auth.decorators.ts
  auth.cookies.ts
  jwt-auth.guard.ts
  roles.guard.ts
  permissions.guard.ts
  ownership.guard.ts
  auth.service.spec.ts
apps/api/src/common/security/
  password.ts  tokens.ts  encryption.ts  security.spec.ts
apps/api/src/common/pipes/zod-validation.pipe.ts
apps/api/src/common/filters/all-exceptions.filter.ts
apps/web/src/app/(auth)/{login,mfa,cambiar-password,recuperar,restablecer}/page.tsx
apps/web/src/app/(student)/mi-cuenta/page.tsx
```

## Criterios de aceptación

- [x] Login correcto emite cookies y devuelve usuario/roles.
- [x] Login fallido incrementa contador y bloquea a los 5.
- [x] MFA obligatorio para educador/admin (si no está configurado, solo puede configurarlo).
- [x] Refresh rota y revoca el anterior.
- [x] Sesión inactiva expira.
- [x] Un estudiante no puede acceder a rutas de admin (`RolesGuard`).
- [x] Auditoría registra login y accesos denegados.
- [x] Pruebas unitarias de auth y seguridad (16).
- [x] Smoke e2e manual contra Postgres (login, refresh, logout, bloqueo, MFA).
- [ ] Pruebas e2e automatizadas (Playwright) en CI.

## Deuda técnica registrada

1. `auth.schemas.ts` duplica los esquemas de `@lucy/contracts` porque los paquetes workspace aún no
   se compilan a `dist`. Al compilar los paquetes, la API debe importar los esquemas directamente.
2. Los códigos de recuperación MFA se generan y persisten, pero aún no se aceptan en
   `POST /auth/mfa/verify`. Pendiente para MVP-01.1.
3. Falta limitación de tasa (rate limiting) en login y recuperación para producción.

## Notas

- No implementar reglas de negocio aquí; solo identidad.
- Reutilizar `AuditService`.
- Ver ADR-0007 y ADR-0008.
