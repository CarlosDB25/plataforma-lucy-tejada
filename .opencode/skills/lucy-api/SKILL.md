---
name: lucy-api
description: Agregar o modificar endpoints en apps/api (NestJS + Prisma), incluyendo validación, RBAC, auditoría, idempotencia y outbox. Úsalo para trabajo de API.
---

# Skill: API Lucy Tejada

## Cuándo usar

- Crear un módulo/endpoint.
- Conectar un caso de uso al dominio.
- Añadir permisos, auditoría u outbox.

## Reglas

1. El controller valida y delega; **no** contiene reglas de negocio.
2. El service abre transacción, carga snapshots, llama al dominio y persiste.
3. Toda mutación relevante escribe `audit_events`.
4. Si notifica, escribe `outbox_events` en la **misma** transacción.
5. Verifica titularidad, no solo rol.
6. Mapea `DomainError.code` a HTTP en un filtro global.

## Pasos

1. Define/actualiza el contrato en `packages/contracts`.
2. Crea `apps/api/src/modules/<área>/`:
   - `<área>.module.ts`
   - `<área>.controller.ts`
   - `<área>.service.ts`
   - DTOs
3. Registra el módulo en `app.module.ts`.
4. Usa `PrismaService` y `AuditService`.
5. Prueba con Supertest en `apps/api/test/`.
6. Documenta con `@ApiTags`/`@ApiOperation`.

## Matrícula (caso crítico)

```ts
await prisma.$transaction(async (tx) => {
  const group = await tx.$queryRaw`SELECT * FROM groups WHERE id = ${groupId} FOR UPDATE`;
  // cargar matrículas activas
  // evaluateEnrollment(...)
  // insert enrollment + update group
  // insert outbox + audit
});
```

## Comandos

```bash
npm run dev:api
npm run db:generate
npm run db:migrate
npm run test -w @lucy/api
```

## Errores comunes

- Regla de negocio en el controller.
- Transacción sin `FOR UPDATE` (sobrecupo).
- Auditar fuera de la transacción.
- Olvidar `whitelist`/`forbidNonWhitelisted`.
- Exponer `passwordHash` en una respuesta.
