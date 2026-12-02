import type { PrismaClient } from '@prisma/client';
import type { Mailer } from './mailer.ts';
import { decryptSecret } from './encryption.ts';
import {
  credentials,
  dataRequestReceived,
  enrollmentConfirmed,
  enrollmentPreinscribed,
  passwordReset,
} from './templates.ts';

interface OutboxRow {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  secretCiphertext: string | null;
  attempts: number;
}

export interface OutboxWorkerOptions {
  batchSize: number;
  pollIntervalMs: number;
  maxAttempts: number;
}

interface HandlerResult {
  recipientEmail: string;
  templateCode: string;
}

type Handler = (row: OutboxRow, mailer: Mailer) => Promise<HandlerResult>;

function payloadOf(row: OutboxRow): Record<string, unknown> {
  return (row.payload ?? {}) as Record<string, unknown>;
}

function stringField(payload: Record<string, unknown>, key: string): string | undefined {
  const value = payload[key];
  return typeof value === 'string' ? value : undefined;
}

function recipientEmailOf(row: OutboxRow): string {
  return stringField(payloadOf(row), 'email') ?? 'sin-destinatario@lucytejada.local';
}

const handlers: Record<string, Handler> = {
  async 'enrollment.confirmed'(row, mailer) {
    const payload = payloadOf(row);
    const email = stringField(payload, 'email');
    if (!email) throw new Error('El evento no incluye correo de destinatario.');
    const rendered = enrollmentConfirmed({
      studentName: stringField(payload, 'studentName'),
      programName: stringField(payload, 'programName'),
      groupCode: stringField(payload, 'groupCode'),
    });
    await mailer.send({ to: email, ...rendered });
    return { recipientEmail: email, templateCode: row.eventType };
  },

  async 'enrollment.preinscribed'(row, mailer) {
    const payload = payloadOf(row);
    const email = stringField(payload, 'email');
    if (!email) throw new Error('El evento no incluye correo de destinatario.');
    const rendered = enrollmentPreinscribed({
      studentName: stringField(payload, 'studentName'),
      programName: stringField(payload, 'programName'),
      groupCode: stringField(payload, 'groupCode'),
    });
    await mailer.send({ to: email, ...rendered });
    return { recipientEmail: email, templateCode: row.eventType };
  },

  async 'user.credentials'(row, mailer) {
    const payload = payloadOf(row);
    const email = stringField(payload, 'email');
    const encryptionKey = process.env.APP_ENCRYPTION_KEY;
    if (!email) throw new Error('El evento no incluye correo de destinatario.');
    if (!encryptionKey || !row.secretCiphertext) {
      throw new Error('No hay secreto cifrado ni APP_ENCRYPTION_KEY para enviar credenciales.');
    }
    const temporaryPassword = decryptSecret(row.secretCiphertext, encryptionKey);
    const rendered = credentials({
      displayName: stringField(payload, 'displayName'),
      email,
      temporaryPassword,
    });
    await mailer.send({ to: email, ...rendered });
    return { recipientEmail: email, templateCode: row.eventType };
  },

  async 'user.password_reset'(row, mailer) {
    const payload = payloadOf(row);
    const email = stringField(payload, 'email');
    const token = stringField(payload, 'token');
    if (!email || !token) throw new Error('El evento de recuperación está incompleto.');
    const rendered = passwordReset({
      displayName: stringField(payload, 'displayName'),
      token,
      expiresAt: stringField(payload, 'expiresAt'),
    });
    await mailer.send({ to: email, ...rendered });
    return { recipientEmail: email, templateCode: row.eventType };
  },

  async 'data_request.received'(row, mailer) {
    const payload = payloadOf(row);
    const email = stringField(payload, 'email');
    if (!email) throw new Error('El evento no incluye correo de destinatario.');
    const rendered = dataRequestReceived({
      requestId: stringField(payload, 'requestId') ?? row.aggregateId,
      type: stringField(payload, 'type'),
      dueAt: stringField(payload, 'dueAt'),
    });
    await mailer.send({ to: email, ...rendered });
    return { recipientEmail: email, templateCode: row.eventType };
  },
};

export class OutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private stopped = false;
  private readonly prisma: PrismaClient;
  private readonly mailer: Mailer;
  private readonly options: OutboxWorkerOptions;

  constructor(prisma: PrismaClient, mailer: Mailer, options: OutboxWorkerOptions) {
    this.prisma = prisma;
    this.mailer = mailer;
    this.options = options;
  }

  async start(): Promise<void> {
    this.stopped = false;
    // Recupera eventos que quedaron PROCESSING por una caída previa del worker.
    await this.prisma.outboxEvent.updateMany({
      where: { status: 'PROCESSING', nextAttemptAt: { lte: new Date() } },
      data: { status: 'PENDING' },
    });
    await this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, this.options.pollIntervalMs);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    while (this.running) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  private async tick(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      await this.processBatch();
    } catch (error) {
      console.error('[worker] error en ciclo', error);
    } finally {
      this.running = false;
    }
  }

  private async processBatch(): Promise<void> {
    const rows = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.$queryRaw<OutboxRow[]>`
        SELECT id, "eventType", "aggregateType", "aggregateId", payload, "secretCiphertext", attempts
        FROM outbox_events
        WHERE status = 'PENDING' AND "nextAttemptAt" <= now()
        ORDER BY "createdAt"
        LIMIT ${this.options.batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      if (claimed.length === 0) return [];

      await tx.outboxEvent.updateMany({
        where: { id: { in: claimed.map((row) => row.id) } },
        data: {
          status: 'PROCESSING',
          nextAttemptAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });

      return claimed;
    });

    for (const row of rows) {
      await this.processOne(row);
    }
  }

  private async processOne(row: OutboxRow): Promise<void> {
    const handler = handlers[row.eventType];
    const fallbackRecipient = recipientEmailOf(row);

    if (!handler) {
      await this.prisma.notificationLog.create({
        data: {
          outboxEventId: row.id,
          recipientEmail: fallbackRecipient,
          templateCode: row.eventType,
          status: 'FAILED',
          error: `Sin handler para el evento ${row.eventType}`,
        },
      });
      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: 'DEAD',
          lastError: `Sin handler para el evento ${row.eventType}`,
          processedAt: new Date(),
        },
      });
      return;
    }

    try {
      const result = await handler(row, this.mailer);
      await this.prisma.notificationLog.create({
        data: {
          outboxEventId: row.id,
          recipientEmail: result.recipientEmail,
          templateCode: result.templateCode,
          status: 'SENT',
          sentAt: new Date(),
        },
      });
      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: { status: 'SENT', processedAt: new Date(), attempts: row.attempts + 1 },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.notificationLog.create({
        data: {
          outboxEventId: row.id,
          recipientEmail: fallbackRecipient,
          templateCode: row.eventType,
          status: 'FAILED',
          error: message,
        },
      });

      const attempts = row.attempts + 1;
      const isDead = attempts >= this.options.maxAttempts;
      const backoffMs = Math.min(60_000 * 2 ** attempts, 60 * 60 * 1000);

      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: isDead ? 'DEAD' : 'PENDING',
          attempts,
          lastError: message,
          nextAttemptAt: new Date(Date.now() + backoffMs),
          processedAt: isDead ? new Date() : null,
        },
      });
    }
  }
}
