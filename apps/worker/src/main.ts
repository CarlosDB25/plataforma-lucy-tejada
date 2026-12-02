import { PrismaClient } from '@prisma/client';
import { OutboxWorker } from './outbox.worker.ts';
import { createMailer } from './mailer.ts';

const prisma = new PrismaClient();
const mailer = createMailer();

const worker = new OutboxWorker(prisma, mailer, {
  batchSize: Number(process.env.OUTBOX_BATCH_SIZE ?? 10),
  pollIntervalMs: Number(process.env.OUTBOX_POLL_INTERVAL_MS ?? 2000),
  maxAttempts: Number(process.env.OUTBOX_MAX_ATTEMPTS ?? 5),
});

let stopping = false;

async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] recibido ${signal}, cerrando…`);
  await worker.stop();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

console.log('[worker] iniciado');
await worker.start();
