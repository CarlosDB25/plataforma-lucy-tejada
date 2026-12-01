# Plataforma de Gestión — Centro Cultural Lucy Tejada

Sistema de gestión académica y administrativa para el Centro Cultural Lucy Tejada (Pereira,
Risaralda). Digitaliza la inscripción, la matrícula por cupos, la asignación de grupos y docentes,
la asistencia, la evaluación cualitativa y la comunicación con estudiantes y acudientes, con
trazabilidad de auditoría y cumplimiento de la Ley 1581 de 2012.

> **Estado:** MVP en construcción por fases. Dominio probado (36 pruebas), autenticación completa
> (MVP-01) verificada contra Postgres, API y web compilando y arrancando. Siguiente: módulo de
> matrícula. Ver [Estado actual](#estado-actual) antes de asumir que algo existe.

---

## 1. Qué es este proyecto

El Centro Cultural Lucy Tejada ofrece siete programas de formación artística y necesita reemplazar
la gestión manual (hojas de cálculo, correo, papel) por una plataforma única. Este repositorio
contiene:

- una **aplicación web** pública (catálogo, inscripción, aviso de privacidad) y privada
  (estudiante/acudiente, educador, administración);
- una **API** de negocio con autenticación, RBAC, auditoría y transacciones atómicas de matrícula;
- un **worker** para procesar la bandeja de salida (correos, notificaciones, tareas diferidas);
- un **paquete de dominio** con las reglas críticas, independiente de frameworks y con pruebas;
- **contratos** compartidos (Zod) entre web y API;
- **documentación operativa y para agentes de IA** en `docs/` y `AGENTS.md`.

### Alcance del MVP (Release 1.0)

| Código | Característica | En MVP |
| ------ | -------------- | ------ |
| CAR-01 | Inscripción en línea | Sí |
| CAR-02 | Matrícula y control de cupos | Sí |
| CAR-03 | Asignación de grupos y docentes | Sí |
| CAR-04 | Consulta de información académica | Sí |
| CAR-05 | Registro de asistencia | Sí |
| CAR-06 | Evaluación cualitativa | Sí |
| CAR-07 | Gestión de usuarios y roles | Parcial (lo mínimo para operar) |
| CAR-08 | Programas y periodos | Parcial (datos semilla + administración básica) |
| CAR-09 | Comunicaciones | Parcial (correo transaccional por outbox) |
| CAR-10 | Reportes y dashboards | Fuera del MVP |
| CAR-11 | Auditoría | Sí |
| CAR-12 | Seguridad y privacidad | Sí |
| CAR-13 | Integración Alcaldía | Fuera del MVP (script CSV opcional) |

Fuente: `Docs/Visión y Alcances – Plataforma de Gestión del Centro Cultural Lucy Tejada (2).pdf` y
`Docs/Especificacion_Arquitectonica_C4_ATAM_Lucy_Tejada_Definitiva_Final_4.pdf`.

---

## 2. Estado actual

### ✅ Hecho y verificado

- **Reglas de dominio** en `packages/domain/` con pruebas ejecutables (`node --test`):
  - Matrícula: cupo máximo, grupo abierto, una matrícula activa por estudiante–programa–periodo,
    retiro que libera exactamente un cupo, reconciliación de contadores, preinscripción.
  - Asistencia: lote sin duplicados, matrícula activa y del mismo grupo, ventana de edición,
    motivo obligatorio tras umbral, historial de cambios, resumen sin contar justificados.
  - Evaluación cualitativa: indicador activo y del programa, nivel de la escala correcta,
    educador asignado (o override administrativo), publicación, motivo para editar publicado,
    promedio solo si la escala tiene valores numéricos.
- **Contratos compartidos** en `packages/contracts/` (Zod): auth, matrícula, consulta académica,
  asistencia, evaluación, solicitudes de datos y consentimientos.
- **Esquema Prisma** completo del MVP (`apps/api/prisma/schema.prisma`) con personas, usuarios,
  roles/permisos, estudiantes, acudientes, educadores, programas, periodos, grupos, matrículas,
  sesiones, asistencia, evaluación, consentimientos, auditoría, outbox, sesiones de auth,
  idempotencia y configuración.
- **Invariantes SQL** (`apps/api/prisma/sql/001-enrollment-invariants.sql`): índice único parcial
  de matrícula activa, checks de capacidad, FKs compuestas grupo/programa/periodo y
  sesión/asistencia, acudiente principal único, trigger de auditoría append-only.
- **Semilla** (`apps/api/prisma/seed.ts`): 7 programas, permisos, roles, admin y educador demo,
  periodo 2027-1, grupos, escala cualitativa e indicadores.
- **Esqueleto API** (`apps/api/`): NestJS + Fastify, Prisma, módulos de salud y auditoría,
  Swagger, validación global, CORS, Helmet, cookies.
- **Autenticación (MVP-01)** en `apps/api/src/modules/identity/`:
  - Login con Argon2id, bloqueo a los 5 intentos durante 15 minutos y auditoría de cada intento.
  - Access token JWT corto + refresh token opaco rotativo en cookies `httpOnly`.
  - Expiración por inactividad (30 min), cambio obligatorio de contraseña temporal.
  - MFA TOTP con secreto cifrado (AES-256-GCM) y códigos de recuperación; obligatorio para
    `EDUCATOR` y `ADMIN`.
  - Recuperación de contraseña por correo vía outbox.
  - Guards globales: `JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`, `OwnershipGuard`.
  - 16 pruebas unitarias de auth y seguridad (`npm test -w @lucy/api`).
- **Pantallas de acceso** en `apps/web/`: login, MFA, cambio de contraseña, recuperar,
  restablecer y mi cuenta (con configuración de MFA).
- **Esqueleto web** (`apps/web/`): Next.js 15 + Tailwind 4; páginas de inicio, inscripción,
  privacidad, términos, solicitudes y login; formulario de inscripción con detección de menor de
  edad y autorización del acudiente.
- **Infraestructura base**: `docker-compose.yml` (Postgres 16 + Mailpit), `.env.example`, CI de
  GitHub Actions, configuración de TypeScript/Prettier/EditorConfig.
- **Verificado en este entorno**: `npm install` completo, `npm run typecheck` limpio en los seis
  workspaces, `npm run build` de API y web, `npm run test -w @lucy/domain` (36 pruebas) y
  `npm test -w @lucy/api` (16 pruebas).

### 🚧 En progreso / siguiente

- Migración inicial de Prisma, invariantes SQL y seed contra un Postgres real (pendiente de Docker).
- Módulo de **matrícula** de la API (transacción con `SELECT ... FOR UPDATE`, idempotencia,
  outbox en la misma transacción).
- Módulo de **asistencia** y **evaluación** de la API conectados al dominio.
- **Worker** de outbox (`apps/worker/`) y envío de correo: código listo, falta conectarlo a la API.
- Pantallas privadas: panel docente, panel administrativo, consulta de matrícula.
- Pruebas e2e de auth con Postgres y Playwright.

### ⛔ Pendiente / fuera del MVP

- Dashboards y reportes (CAR-10).
- Integración automática con la Alcaldía (CAR-13).
- Gestión avanzada de usuarios/roles más allá de lo operativo.
- Flujo completo de solicitudes de hábeas data en la interfaz (hoy hay canal manual).
- Notificaciones SMS/WhatsApp.
- Aplicación móvil nativa.

### ✅ Verificado de punta a punta (2026-12-01)

- Postgres 16 y Mailpit levantados con `docker compose up -d`.
- Migraciones aplicadas (`20260101000000_init` y `20260101000100_invariants`) y seed cargado.
- API arrancada y probada con `curl`: login real, `/auth/me`, rotación de refresh (el token
  anterior deja de servir), logout que revoca la sesión, bloqueo tras 5 intentos y flujo completo
  de MFA (setup → enable → login con desafío → verify) con códigos TOTP reales.
- Web arrancada y probada: páginas públicas y privadas responden 200; el rewrite `/api/*` hacia la
  API funciona y el login a través de la web devuelve 200.
- Auditoría confirmada en la base (`auth.login` SUCCESS/FAILURE/DENIED).

### ⚠️ Pendiente de verificar

- Envío real de correo (outbox → Mailpit) de punta a punta.
- Pruebas e2e automatizadas (Playwright) y de integración en CI con Postgres.

---

## 3. Arquitectura

```
┌─────────────────────────┐        ┌──────────────────────────┐
│  apps/web (Next.js)     │  HTTP  │  apps/api (NestJS)       │
│  C1: presentación       │ ─────► │  C2: lógica de negocio   │
└─────────────────────────┘        └───────────┬──────────────┘
                                               │ Prisma
                                   ┌───────────▼──────────────┐
                                   │ PostgreSQL 16            │
                                   │ + outbox + auditoría     │
                                   └───────────┬──────────────┘
                                               │ SELECT ... SKIP LOCKED
                                   ┌───────────▼──────────────┐
                                   │ apps/worker              │
                                   │ correo / tareas          │
                                   └──────────────────────────┘
```

- **Monorepo** con npm workspaces (ver ADR-0001). Se eligió npm porque es el gestor disponible en
  el entorno; el diseño no depende del gestor.
- **Dominio puro** en `packages/domain`: sin NestJS, sin Prisma, sin fechas implícitas. Recibe
  snapshots y devuelve `Result<T, DomainError>`.
- **Contratos** en `packages/contracts`: Zod como fuente única de validación y tipos.
- **Outbox transaccional**: la matrícula y el evento de correo se escriben en la misma transacción.
  El worker los procesa con `FOR UPDATE SKIP LOCKED` y reintentos.
- **Auditoría append-only**: tabla `audit_events` protegida por trigger; sin secretos ni PII
  innecesaria (redacción en `audit.types.ts`).

Decisiones detalladas en `docs/decisions/` (ADRs).

---

## 4. Estructura del repositorio

```
.
├── AGENTS.md                  Guía para agentes de IA
├── README.md                  Este documento
├── docs/
│   ├── ai/                    Contexto operativo para agentes
│   ├── decisions/             ADRs (decisiones de arquitectura)
│   ├── tasks/                 Especificaciones por fase (MVP-00 … MVP-08)
│   ├── architecture/          Diagramas y notas de arquitectura
│   ├── runbooks/              Operación, despliegue, incidentes
│   └── product/               Alcance, glosario, preguntas abiertas
├── apps/
│   ├── web/                   Next.js 15 (C1)
│   ├── api/                   NestJS + Fastify + Prisma (C2)
│   └── worker/                Procesador de outbox
├── packages/
│   ├── domain/                Reglas de negocio puras + tests
│   ├── contracts/             Esquemas Zod compartidos
│   ├── config/                Configuración compartida (tsconfig, lint)
│   └── testing/               Utilidades de prueba
├── infra/                     Docker, scripts, despliegue
├── docker-compose.yml         Postgres + Mailpit para desarrollo
└── .github/workflows/ci.yml   Integración continua
```

---

## 5. Cómo ejecutar

### Requisitos

- Node.js ≥ 22 (probado con Node 26).
- PostgreSQL 16 (o Docker).
- npm ≥ 10.

### Puesta en marcha

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Editar .env con secretos locales

# 3. Levantar Postgres y Mailpit
docker compose up -d

# 4. Generar cliente Prisma y migrar (incluye los invariantes SQL)
npm run db:generate
npm run db:migrate

# 5. Sembrar datos demo
npm run db:seed

# 6. Arrancar API y web
npm run dev
```

- Web: <http://localhost:3000>
- API: <http://localhost:3001/api/v1>
- Swagger: <http://localhost:3001/api/docs>
- Mailpit: <http://localhost:8025>

### Pruebas

```bash
npm run test:domain    # reglas de dominio (no requiere dependencias)
npm test               # todas las suites (requiere npm install)
npm run typecheck
```

Credenciales demo tras la semilla:

| Rol | Correo | Contraseña temporal |
| --- | ------ | ------------------- |
| Administración | `admin@lucytejada.local` | `LucyAdmin2026!` |
| Educador | `educador.demo@lucytejada.local` | `Educador2026!` |

> Las cuentas se crean con `mustChangePassword = true`. Cambiar las credenciales demo antes de
> cualquier despliegue.

---

## 6. Reglas de negocio que no se pueden romper

1. **Cupo**: nunca se supera `maxCapacity`; el contador `occupiedCount` se actualiza en la misma
   transacción que la matrícula.
2. **Matrícula única activa**: un estudiante no puede tener dos matrículas `PREINSCRITO` o
   `MATRICULADO` en el mismo programa y periodo (índice único parcial).
3. **Retiro**: libera exactamente un cupo y deja historial; no borra la matrícula.
4. **Menores de edad**: el acudiente es la identidad operativa; recibe credenciales y autoriza el
   tratamiento. No hay transferencia automática de cuenta al cumplir 18.
5. **Asistencia**: solo para matrículas activas del grupo de la sesión; edición dentro de la
   ventana configurada (7 días por defecto); motivo obligatorio tras el umbral (48 h por defecto).
6. **Evaluación cualitativa**: escala ordinal configurable; sin promedio numérico salvo que el
   centro apruebe equivalencias.
7. **Auditoría**: append-only; registra inicios de sesión, mutaciones, accesos denegados, lecturas
   sensibles y exportaciones, sin contraseñas ni tokens.
8. **Idempotencia**: la inscripción acepta `idempotencyKey`; reintentos no duplican matrículas.

Detalle en `docs/ai/04-BUSINESS-RULES.md`.

---

## 7. Convenciones

- **UI en español**, mensajes y fechas en `es-CO`.
- **Código en inglés**: variables, funciones, tipos, nombres de archivos.
- **Documentación en español**.
- **Fechas**: ISO 8601 en API; `YYYY-MM-DD` para fechas sin hora.
- **IDs**: UUID v4.
- **Errores de dominio**: `DomainError` con `code` estable; la API los mapea a HTTP.
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

---

## 8. Cómo continuar (para personas y agentes)

1. Lee `AGENTS.md` y `docs/ai/00-START-HERE.md`.
2. Revisa `docs/tasks/` para saber qué fase está activa y qué archivos toca.
3. No implementes reglas de negocio fuera de `packages/domain`; la API solo orquesta.
4. Antes de tocar matrícula, lee `docs/ai/04-BUSINESS-RULES.md` y el ADR-0006.
5. Si una regla no está documentada, **no la inventes**: regístrala en
   `docs/product/OPEN-QUESTIONS.md` y pregunta.

### Orden de fases sugerido

| Fase | Contenido | Estado |
| ---- | --------- | ------ |
| MVP-00 | Fundaciones, documentación, monorepo | ✅ |
| MVP-01 | Identidad, auth, RBAC, auditoría | 🚧 |
| MVP-02 | Catálogo público e inscripción/matrícula | 🚧 |
| MVP-03 | Grupos, docentes, consulta académica | ⛔ |
| MVP-04 | Asistencia | ⛔ |
| MVP-05 | Evaluación cualitativa | ⛔ |
| MVP-06 | Comunicaciones y outbox | ⛔ |
| MVP-07 | Administración y reportes básicos | ⛔ |
| MVP-08 | Endurecimiento, pruebas, despliegue | ⛔ |

---

## 9. Decisiones de producto

Las decisiones confirmadas por el centro están en `docs/product/OPEN-QUESTIONS.md`. Resumen:

- Matrícula con **confirmación automática configurable**.
- Escala cualitativa de **4 niveles**: Bajo rendimiento, En proceso, Adecuado, Destacado, sin
  promedio numérico.
- Un estudiante puede estar en **programas distintos** en el mismo periodo.
- **Sin documentos ni pagos** en el MVP; notificaciones solo por correo.
- Matrícula permitida **fuera de la ventana del periodo**; el control es grupo `OPEN` + cupo.
- **Sin transferencia automática** de cuenta al cumplir 18.
- Alcaldía fuera del MVP (CSV opcional); reportes de cupos/ocupación y asistencia.

Pendiente institucional (no bloquea desarrollo, sí producción): plazo de conservación de datos,
aprobación jurídica de textos legales, proveedor de correo y proveedor PaaS.

---

## 10. Licencia y uso

Proyecto académico/institucional. Uso restringido al Centro Cultural Lucy Tejada y a su equipo
autorizado. No distribuir datos personales de estudiantes.
