import { Injectable, NotFoundException } from '@nestjs/common';
import { DataRequestStatus, DataRequestType, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { requestMeta } from '../../common/http/request-meta';
import type { FastifyRequest } from 'fastify';

export interface DataRequestInput {
  type: DataRequestType;
  description: string;
  requesterEmail: string;
  requesterDocumentNumber: string;
}

export function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return result;
}

@Injectable()
export class LegalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createDataRequest(input: DataRequestInput, request: FastifyRequest) {
    const person = await this.prisma.person.findUnique({
      where: { documentNumber: input.requesterDocumentNumber },
    });
    const matchesPerson =
      person && person.email.toLowerCase() === input.requesterEmail.trim().toLowerCase();

    const receivedAt = new Date();
    const dueAt = addBusinessDays(receivedAt, 15);

    const created = await this.prisma.dataSubjectRequest.create({
      data: {
        requesterPersonId: matchesPerson ? person.id : null,
        requesterEmail: input.requesterEmail.trim().toLowerCase(),
        requesterDocumentNumber: input.requesterDocumentNumber.trim(),
        type: input.type,
        description: input.description,
        status: DataRequestStatus.RECEIVED,
        receivedAt,
        dueAt,
      },
    });

    await this.prisma.outboxEvent.create({
      data: {
        eventType: 'data_request.received',
        aggregateType: 'DataSubjectRequest',
        aggregateId: created.id,
        payload: {
          email: input.requesterEmail.trim().toLowerCase(),
          requestId: created.id,
          type: created.type,
          dueAt: dueAt.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });

    const meta = requestMeta(request);
    await this.audit.record({
      eventType: 'legal.data_request_received',
      action: 'CREATE',
      entityType: 'DataSubjectRequest',
      entityId: created.id,
      metadata: { type: created.type, linkedPerson: Boolean(matchesPerson) },
      ...meta,
    });

    return {
      id: created.id,
      status: created.status,
      receivedAt: created.receivedAt.toISOString(),
      dueAt: created.dueAt?.toISOString() ?? null,
      message:
        'Solicitud recibida. El centro responderá dentro de los plazos legales (10 días hábiles para consultas y 15 para reclamos).',
    };
  }

  async getDataRequest(id: string) {
    const request = await this.prisma.dataSubjectRequest.findUnique({ where: { id } });
    if (!request) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'No se encontró la solicitud indicada.',
      });
    }
    return {
      id: request.id,
      status: request.status,
      type: request.type,
      receivedAt: request.receivedAt.toISOString(),
      dueAt: request.dueAt?.toISOString() ?? null,
      resolvedAt: request.resolvedAt?.toISOString() ?? null,
    };
  }

  async listDataRequests() {
    const requests = await this.prisma.dataSubjectRequest.findMany({
      orderBy: { receivedAt: 'desc' },
      take: 200,
    });
    return requests.map((request) => ({
      id: request.id,
      type: request.type,
      description: request.description,
      status: request.status,
      requesterEmail: request.requesterEmail,
      requesterDocumentNumber: request.requesterDocumentNumber,
      receivedAt: request.receivedAt.toISOString(),
      dueAt: request.dueAt?.toISOString() ?? null,
      resolvedAt: request.resolvedAt?.toISOString() ?? null,
      resolution: request.resolution,
    }));
  }

  async updateDataRequest(
    id: string,
    input: { status: DataRequestStatus; resolution?: string | null },
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const existing = await this.prisma.dataSubjectRequest.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'No se encontró la solicitud indicada.',
      });
    }

    const resolved = input.status === DataRequestStatus.RESOLVED || input.status === DataRequestStatus.REJECTED;
    const updated = await this.prisma.dataSubjectRequest.update({
      where: { id },
      data: {
        status: input.status,
        resolution: input.resolution ?? existing.resolution,
        resolvedAt: resolved ? new Date() : null,
      },
    });

    const meta = requestMeta(request);
    await this.audit.record({
      eventType: 'legal.data_request_updated',
      actorUserId,
      action: 'UPDATE',
      entityType: 'DataSubjectRequest',
      entityId: id,
      before: { status: existing.status },
      after: { status: updated.status },
      ...meta,
    });

    return {
      id: updated.id,
      status: updated.status,
      resolvedAt: updated.resolvedAt?.toISOString() ?? null,
      resolution: updated.resolution,
    };
  }
}
