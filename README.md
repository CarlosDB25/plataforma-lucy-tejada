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
- **API operativa** (`apps/api/src/modules/`): catálogo público de programas y grupos, inscripción
  pública idempotente con bloqueo de cupo (`SELECT … FOR UPDATE`), confirmación y retiro de
  matrícula, consulta académica (`/academic/me` y consulta administrativa), módulo docente
  (grupos, sesiones, asistencia, evaluación y publicación) y módulo administrativo (usuarios,
  auditoría paginada, reportes de ocupación y asistencia con exportación CSV auditada, outbox con
  reintento y hábeas data).
- **Estructura académica administrable** (`structure`): CRUD de programas, periodos, grupos, cupos,
  horarios y asignación de educador desde la pestaña «Estructura» del panel, con validación de
  cupo vs. ocupación, choque de horario del educador (D-09) y apertura de grupos solo en periodos
  habilitados.
- **Consentimientos versionados** (`legal`): versiones vigentes `2026-11`, registro en la
  inscripción, estado en `/auth/me` y aceptación autenticada de aviso de privacidad y términos.
- **Hábeas data real**: formulario público con radicado y consulta de estado, correo de
  confirmación por outbox, plazo de 15 días hábiles y gestión administrativa con respuesta al
  ciudadano. La solicitud guarda correo y documento del titular.
- **Worker de outbox** (`apps/worker/`): procesa `user.credentials`, `user.password_reset`,
  `enrollment.confirmed`, `data_request.received`, con reintentos y backoff, estado `DEAD`,
  plantillas de correo y persistencia en `notification_logs`. Incluido en `npm run dev`.
- **Paneles privados** (`apps/web/`): `/mi-cuenta` con información académica y consentimientos,
  `/docente` con asistencia y evaluación cualitativa, `/admin` con usuarios, estructura académica,
  auditoría, reportes, notificaciones (reintento) y hábeas data.
- **Dominio compilado**: `@lucy/domain` se compila a CommonJS (`dist/`) para que la API lo consuma
  sin mezclar módulos; `predev`, `prebuild` y `pretypecheck` lo construyen antes.
- **Pruebas de concurrencia** (`apps/api/test/enrollment.concurrency.spec.ts`): inscripciones
  simultáneas contra el último cupo verifican que el cupo se asigna una sola vez, que
  `occupiedCount` nunca supera `maxCapacity` y que las transacciones perdedoras hacen rollback.
  El CI aplica migraciones, carga el seed y ejecuta `npm run test:e2e`.
- **Verificado en este entorno**: `npm install` completo, `npm run typecheck` limpio en los seis
  workspaces, `npm run build` de API y web, `npm run test:domain` (57 pruebas),
  `npm test -w @lucy/api` (23 pruebas) y `npm run test:e2e` (2 pruebas de concurrencia contra
  Postgres).

### 🚧 En progreso / siguiente

- Pruebas e2e automatizadas (Playwright) en CI con Postgres.
- Notificaciones de cambios de matrícula y recordatorios de sesión.

### ⛔ Pendiente / fuera del MVP

- Integración automática con la Alcaldía (CAR-13).
- Gestión avanzada de usuarios/roles más allá de lo operativo.
- Notificaciones SMS/WhatsApp.
- Aplicación móvil nativa.

### ✅ Verificado de punta a punta (2026-12-01)

- Postgres 16 y Mailpit levantados con `docker compose up -d` (Postgres publicado en
  `POSTGRES_HOST_PORT`, por defecto 5432).
- Migraciones aplicadas (`init`, `invariants` y `data_request_contact`) y seed cargado.
- API, web y worker arrancados con `npm run dev`.
- Recorrido completo por API: catálogo → inscripción idempotente → correo de credenciales en
  Mailpit → cambio de contraseña → MFA → consulta académica → consentimientos → radicación y
  consulta de hábeas data → panel admin (usuarios, auditoría, reportes, outbox con reintento,
  hábeas data) → panel docente (sesión, asistencia, evaluación y publicación). 50/50
  verificaciones exitosas y outbox sin eventos `DEAD`.
- Recorrido en navegador (modo visible): login con MFA de administrador, educador y estudiante;
  `/admin` con sus cinco pestañas; `/docente` con resumen, sesiones, asistencia y evaluación;
  `/mi-cuenta` con información académica y consentimientos; `/solicitudes` con radicado y fecha
  límite.
- Correos visibles en Mailpit (`http://localhost:8025`) para credenciales, solicitudes y
  recuperación de contraseña.

### ⚠️ Pendiente de verificar

- Pruebas e2e automatizadas en CI (hoy la verificación es manual/script local).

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
# Si el puerto 5432 está ocupado, define POSTGRES_HOST_PORT (p. ej. 55432) y ajusta
# DATABASE_URL en .env.
docker compose up -d

# 4. Generar cliente Prisma y migrar (incluye los invariantes SQL)
npm run db:generate
npm run db:migrate:deploy

# 5. Sembrar datos demo
npm run db:seed

# 6. Arrancar API, web y worker de outbox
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
node scripts/smoke-e2e.cjs   # recorrido e2e con la pila levantada (API, web, worker y Mailpit)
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
| MVP-01 | Identidad, auth, RBAC, auditoría | ✅ |
| MVP-02 | Catálogo público e inscripción/matrícula | ✅ |
| MVP-03 | Grupos, docentes, consulta académica | ✅ |
| MVP-04 | Asistencia | ✅ |
| MVP-05 | Evaluación cualitativa | ✅ |
| MVP-06 | Comunicaciones y outbox | ✅ |
| MVP-07 | Administración y reportes básicos | ✅ |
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
