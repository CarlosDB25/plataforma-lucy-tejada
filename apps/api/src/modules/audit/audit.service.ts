import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { redactAuditPayload, type AuditEventInput } from './audit.types';

type AuditClient = PrismaClient | Prisma.TransactionClient;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditEventInput, client: AuditClient = this.prisma): Promise<void> {
    const asJson = (
      value: Record<string, unknown> | null | undefined,
    ): Prisma.InputJsonValue | undefined =>
      (redactAuditPayload(value) ?? undefined) as Prisma.InputJsonValue | undefined;

    await client.auditEvent.create({
      data: {
        eventType: input.eventType,
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        result: input.result ?? 'SUCCESS',
        before: asJson(input.before),
        after: asJson(input.after),
        metadata: asJson(input.metadata),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }
}
