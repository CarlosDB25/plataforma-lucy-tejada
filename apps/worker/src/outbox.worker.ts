import type { PrismaClient } from '@prisma/client';
import type { Mailer } from './mailer.js';

interface OutboxRow {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  attempts: number;
}

export interface OutboxWorkerOptions {
  batchSize: number;
  pollIntervalMs: number;
  maxAttempts: number;
}

type Handler = (row: OutboxRow, mailer: Mailer) => Promise<void>;

const handlers: Record<string, Handler> = {
  async 'enrollment.confirmed'(row, mailer) {
    const payload = row.payload as { email?: string; studentName?: string } | null;
    if (!payload?.email) return;
    await mailer.send({
      to: payload.email,
      subject: 'Matrícula confirmada — Centro Cultural Lucy Tejada',
      text: `Hola ${payload.studentName ?? ''}, tu matrícula fue confirmada.`,
    });
  },

  async 'user.credentials'(row, mailer) {
    const payload = row.payload as
      | { email?: string; displayName?: string; temporaryPassword?: string }
      | null;
    if (!payload?.email || !payload.temporaryPassword) return;
    await mailer.send({
      to: payload.email,
      subject: 'Acceso a la Plataforma — Centro Cultural Lucy Tejada',
      text: [
        `Hola ${payload.displayName ?? ''},`,
        '',
        'Se creó tu acceso a la plataforma.',
        `Correo: ${payload.email}`,
        `Contraseña temporal: ${payload.temporaryPassword}`,
        '',
        'Debes cambiarla en el primer ingreso.',
      ].join('\n'),
    });
  },
};

export class OutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly mailer: Mailer,
    private readonly options: OutboxWorkerOptions,
  ) {}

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
    // Espera a que termine el ciclo actual.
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
    // Reclama el lote de forma atómica: bloquea filas PENDING, las marca PROCESSING
    // y las devuelve. Así dos workers no procesan el mismo evento.
    const rows = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.$queryRaw<OutboxRow[]>`
        SELECT id, "eventType", "aggregateType", "aggregateId", payload, attempts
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
          // Si el worker cae, el evento se puede reclamar de nuevo tras este plazo.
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

    if (!handler) {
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
      await handler(row, this.mailer);
      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: { status: 'SENT', processedAt: new Date(), attempts: row.attempts + 1 },
      });
    } catch (error) {
      const attempts = row.attempts + 1;
      const isDead = attempts >= this.options.maxAttempts;
      const backoffMs = Math.min(60_000 * 2 ** attempts, 60 * 60 * 1000);

      await this.prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          status: isDead ? 'DEAD' : 'PENDING',
          attempts,
          lastError: error instanceof Error ? error.message : String(error),
          nextAttemptAt: new Date(Date.now() + backoffMs),
          processedAt: isDead ? new Date() : null,
        },
      });
    }
  }
}
