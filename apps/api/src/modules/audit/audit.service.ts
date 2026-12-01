import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { redactAuditPayload, type AuditEventInput } from './audit.types';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditEventInput): Promise<void> {
    const asJson = (
      value: Record<string, unknown> | null | undefined,
    ): Prisma.InputJsonValue | undefined =>
      (redactAuditPayload(value) ?? undefined) as Prisma.InputJsonValue | undefined;

    await this.prisma.auditEvent.create({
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
