import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { ConfigService } from '@nestjs/config';
import type { FastifyRequest } from 'fastify';
import { DomainError } from '@lucy/domain';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { AuditService } from '../src/modules/audit/audit.service';
import {
  ConsentsService,
  CURRENT_CONSENT_VERSIONS,
} from '../src/modules/legal/consents.service';
import { EnrollmentsService } from '../src/modules/enrollments/enrollments.service';
import type { EnrollmentCreateBody } from '../src/modules/enrollments/enrollments.schemas';

loadEnv({ path: resolve(__dirname, '../../../.env'), quiet: true });

jest.setTimeout(120_000);

const RUN_ID = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const EMAIL_PREFIX = `concurrency-${RUN_ID}`;
const ACTIVE_STATUSES = ['PREINSCRITO', 'MATRICULADO'] as const;

interface Fixture {
  programId: string;
  periodId: string;
  groupId: string;
  label: string;
  sequence: number;
}

const request = {
  ip: '127.0.0.1',
  headers: { 'user-agent': 'enrollment-concurrency-spec' },
} as unknown as FastifyRequest;

let prisma: PrismaService;
let service: EnrollmentsService;
const fixtures: Fixture[] = [];
let fixtureSequence = 0;

function payload(fixture: Fixture, index: number): EnrollmentCreateBody {
  const sequence = String(index + 1).padStart(2, '0');
  const documentNumber = `${RUN_ID.slice(-10)}${fixture.sequence}${sequence}`;

  return {
    idempotencyKey: `${EMAIL_PREFIX}-${fixture.label}-${sequence}`,
    student: {
      documentType: 'CC',
      documentNumber,
      firstName: 'Estudiante',
      lastName: `Concurrencia ${sequence}`,
      birthDate: '1995-05-15',
      gender: 'PREFER_NOT_TO_SAY',
      email: `${EMAIL_PREFIX}-${fixture.label}-${sequence}@example.test`,
      phone: '3000000000',
      address: 'Calle 1 # 2-3',
      neighborhood: 'Centro',
      city: 'Pereira',
      department: 'Risaralda',
      country: 'Colombia',
    },
    guardian: null,
    programId: fixture.programId,
    periodId: fixture.periodId,
    groupId: fixture.groupId,
    consents: {
      privacyNoticeVersion: CURRENT_CONSENT_VERSIONS.privacyNotice,
      termsVersion: CURRENT_CONSENT_VERSIONS.terms,
      dataProcessingAccepted: true,
      guardianAuthorizationAccepted: false,
    },
  };
}

async function createFixture(label: string, maxCapacity: number): Promise<Fixture> {
  fixtureSequence += 1;
  const program = await prisma.program.create({
    data: { code: `CONC-${RUN_ID}-${label}`, name: `Programa concurrencia ${RUN_ID} ${label}` },
  });
  const period = await prisma.period.create({
    data: {
      name: `Periodo concurrencia ${RUN_ID} ${label}`,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      enrollmentStartAt: new Date('2026-01-01T00:00:00.000Z'),
      enrollmentEndAt: new Date('2026-12-31T00:00:00.000Z'),
      status: 'ENROLLMENT_OPEN',
    },
  });
  const group = await prisma.group.create({
    data: {
      programId: program.id,
      periodId: period.id,
      code: `G-${label}`,
      maxCapacity,
      occupiedCount: 0,
      status: 'OPEN',
    },
  });

  const fixture: Fixture = {
    programId: program.id,
    periodId: period.id,
    groupId: group.id,
    label,
    sequence: fixtureSequence,
  };
  fixtures.push(fixture);
  return fixture;
}

async function register(attempts: number, fixture: Fixture) {
  return Promise.allSettled(
    Array.from({ length: attempts }, (_, index) =>
      service.createPublic(payload(fixture, index), request),
    ),
  );
}

function rejectedCodes(results: PromiseSettledResult<unknown>[]): string[] {
  return results
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => (result.reason instanceof DomainError ? result.reason.code : 'UNKNOWN'));
}

beforeAll(async () => {
  prisma = new PrismaService();
  await prisma.$connect();
  service = new EnrollmentsService(
    prisma,
    new AuditService(prisma),
    new ConsentsService(prisma),
    new ConfigService({ APP_ENCRYPTION_KEY: process.env.APP_ENCRYPTION_KEY ?? '' }),
  );
});

afterAll(async () => {
  if (!prisma) return;

  const programIds = fixtures.map((fixture) => fixture.programId);
  const periodIds = fixtures.map((fixture) => fixture.periodId);
  const groupIds = fixtures.map((fixture) => fixture.groupId);

  await prisma.$executeRaw`
    DELETE FROM notification_logs
    WHERE "outboxEventId" IN (
      SELECT id FROM outbox_events WHERE payload->>'email' LIKE ${`${EMAIL_PREFIX}%`}
    )
  `;
  await prisma.$executeRaw`
    DELETE FROM outbox_events WHERE payload->>'email' LIKE ${`${EMAIL_PREFIX}%`}
  `;
  // `audit_events` es append-only por diseño; no se limpia desde la prueba.
  await prisma.enrollment.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.consent.deleteMany({
    where: { person: { email: { startsWith: EMAIL_PREFIX } } },
  });
  await prisma.authSession.deleteMany({
    where: { user: { person: { email: { startsWith: EMAIL_PREFIX } } } },
  });
  await prisma.passwordResetToken.deleteMany({
    where: { user: { person: { email: { startsWith: EMAIL_PREFIX } } } },
  });
  await prisma.mfaRecoveryCode.deleteMany({
    where: { user: { person: { email: { startsWith: EMAIL_PREFIX } } } },
  });
  await prisma.userRole.deleteMany({
    where: { user: { person: { email: { startsWith: EMAIL_PREFIX } } } },
  });
  await prisma.user.deleteMany({
    where: { person: { email: { startsWith: EMAIL_PREFIX } } },
  });
  await prisma.student.deleteMany({
    where: { person: { email: { startsWith: EMAIL_PREFIX } } },
  });
  await prisma.person.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.period.deleteMany({ where: { id: { in: periodIds } } });
  await prisma.program.deleteMany({ where: { id: { in: programIds } } });

  await prisma.$disconnect();
});

describe('enrollment concurrency', () => {
  it('reserves the last seat exactly once', async () => {
    const fixture = await createFixture('last-seat', 1);
    const attempts = 8;

    const results = await register(attempts, fixture);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');

    expect(fulfilled).toHaveLength(1);
    expect(rejectedCodes(results)).toHaveLength(attempts - 1);
    for (const code of rejectedCodes(results)) {
      expect(['GROUP_FULL', 'GROUP_NOT_OPEN']).toContain(code);
    }

    const group = await prisma.group.findUniqueOrThrow({ where: { id: fixture.groupId } });
    expect(group.occupiedCount).toBe(1);
    expect(group.status).toBe('FULL');

    const activeEnrollments = await prisma.enrollment.count({
      where: { groupId: fixture.groupId, status: { in: [...ACTIVE_STATUSES] } },
    });
    expect(activeEnrollments).toBe(1);

    const persistedStudents = await prisma.person.count({
      where: { email: { startsWith: `${EMAIL_PREFIX}-${fixture.label}` } },
    });
    expect(persistedStudents).toBe(1);
  });

  it('never exceeds capacity when several seats are contested', async () => {
    const fixture = await createFixture('five-seats', 5);
    const attempts = 10;

    const results = await register(attempts, fixture);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');

    expect(fulfilled).toHaveLength(5);
    for (const code of rejectedCodes(results)) {
      expect(['GROUP_FULL', 'GROUP_NOT_OPEN']).toContain(code);
    }

    const group = await prisma.group.findUniqueOrThrow({ where: { id: fixture.groupId } });
    expect(group.occupiedCount).toBe(5);
    expect(group.status).toBe('FULL');

    const activeEnrollments = await prisma.enrollment.count({
      where: { groupId: fixture.groupId, status: { in: [...ACTIVE_STATUSES] } },
    });
    expect(activeEnrollments).toBe(5);

    const violations = await prisma.$queryRaw<Array<{ count: number }>>`
      SELECT count(*)::int AS count
      FROM groups
      WHERE id = ${fixture.groupId}::uuid
        AND "occupiedCount" > "maxCapacity"
    `;
    expect(violations[0]?.count).toBe(0);
  });
});
