import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { hashPassword } from '../../common/security/password';
import { hashRefreshToken } from '../../common/security/tokens';
import type { AuditService } from '../audit/audit.service';
import { AuthService } from './auth.service';

interface FakeUser {
  id: string;
  personId: string;
  email: string;
  passwordHash: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  mfaEnabled: boolean;
  mfaSecretEncrypted: string | null;
  mustChangePassword: boolean;
  lastLoginAt: Date | null;
  person: { firstName: string; lastName: string };
  roles: Array<{ role: { code: string; permissions: Array<{ permission: { code: string } }> } }>;
}

interface FakeSession {
  id: string;
  userId: string;
  refreshTokenHash: string;
  lastActivityAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  ipAddress: string | null;
  userAgent: string | null;
}

class FakePrisma {
  users: FakeUser[] = [];
  sessions: FakeSession[] = [];
  seq = 0;

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}-${this.seq}`;
  }

  readonly user = {
    findUnique: async (args: { where: { id?: string; email?: string } }) => {
      const user = this.users.find(
        (candidate) =>
          (args.where.id && candidate.id === args.where.id) ||
          (args.where.email && candidate.email === args.where.email),
      );
      return user ? { ...user } : null;
    },
    findUniqueOrThrow: async (args: { where: { id: string } }) => {
      const user = this.users.find((candidate) => candidate.id === args.where.id);
      if (!user) throw new Error('Usuario no encontrado');
      return { ...user };
    },
    update: async (args: { where: { id: string }; data: Partial<FakeUser> }) => {
      const user = this.users.find((candidate) => candidate.id === args.where.id);
      if (!user) throw new Error('Usuario no encontrado');
      Object.assign(user, args.data);
      return { ...user };
    },
  };

  readonly authSession = {
    create: async (args: { data: Omit<FakeSession, 'id' | 'revokedAt'> }) => {
      const session: FakeSession = {
        id: this.nextId('session'),
        revokedAt: null,
        ...args.data,
      };
      this.sessions.push(session);
      return session;
    },
    findUnique: async (args: { where: { refreshTokenHash?: string; id?: string } }) => {
      const session = this.sessions.find(
        (candidate) =>
          (args.where.refreshTokenHash &&
            candidate.refreshTokenHash === args.where.refreshTokenHash) ||
          (args.where.id && candidate.id === args.where.id),
      );
      if (!session) return null;
      const user = this.users.find((candidate) => candidate.id === session.userId);
      return { ...session, user };
    },
    update: async (args: { where: { id: string }; data: Partial<FakeSession> }) => {
      const session = this.sessions.find((candidate) => candidate.id === args.where.id);
      if (!session) throw new Error('Sesión no encontrada');
      Object.assign(session, args.data);
      return session;
    },
    updateMany: async () => ({ count: 0 }),
  };

  readonly outboxEvent = { create: async () => ({ id: 'outbox-1' }) };
  readonly passwordResetToken = {
    create: async () => ({ id: 'reset-1' }),
    findUnique: async () => null,
    update: async () => ({}),
  };
  readonly mfaRecoveryCode = {
    deleteMany: async () => ({ count: 0 }),
    createMany: async () => ({ count: 0 }),
  };

  async $transaction(promises: Array<Promise<unknown>>): Promise<unknown[]> {
    return Promise.all(promises);
  }
}

const config: Pick<ConfigService, 'get'> = {
  get: (key: string, defaultValue?: unknown) => {
    const values: Record<string, unknown> = {
      JWT_ACCESS_SECRET: 'test-access-secret-with-enough-length',
      JWT_ACCESS_TTL_SECONDS: 900,
      JWT_REFRESH_TTL_DAYS: 7,
      SESSION_INACTIVITY_MINUTES: 30,
      AUTH_MAX_FAILED_ATTEMPTS: 5,
      AUTH_LOCK_MINUTES: 15,
      AUTH_MFA_REQUIRED_ROLES: 'EDUCATOR,ADMIN',
      APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    };
    return key in values ? values[key] : defaultValue;
  },
};

function buildUser(overrides: Partial<FakeUser> = {}): FakeUser {
  return {
    id: 'user-1',
    personId: 'person-1',
    email: 'estudiante@lucy.local',
    passwordHash: '',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    lockedUntil: null,
    mfaEnabled: false,
    mfaSecretEncrypted: null,
    mustChangePassword: false,
    lastLoginAt: null,
    person: { firstName: 'Ana', lastName: 'Pérez' },
    roles: [{ role: { code: 'STUDENT', permissions: [] } }],
    ...overrides,
  };
}

const meta = { ipAddress: '127.0.0.1', userAgent: 'jest' };

describe('AuthService', () => {
  let prisma: FakePrisma;
  let audit: { record: jest.Mock };
  let service: AuthService;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await hashPassword('ClaveSegura2026!');
  });

  beforeEach(() => {
    prisma = new FakePrisma();
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new AuthService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      config as ConfigService,
    );
  });

  it('autentica con credenciales válidas y crea sesión', async () => {
    prisma.users.push(buildUser({ passwordHash }));

    const outcome = await service.login('  Estudiante@Lucy.Local ', 'ClaveSegura2026!', meta);

    expect(outcome.status).toBe('AUTHENTICATED');
    expect(outcome.tokens?.accessToken).toBeTruthy();
    expect(outcome.tokens?.refreshToken).toBeTruthy();
    expect(outcome.user?.displayName).toBe('Ana Pérez');
    expect(prisma.sessions).toHaveLength(1);
    expect(prisma.users[0]?.lastLoginAt).toBeInstanceOf(Date);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'auth.login', result: 'SUCCESS' }),
    );
  });

  it('rechaza un correo desconocido sin revelar si existe', async () => {
    await expect(service.login('nadie@lucy.local', 'x', meta)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ result: 'FAILURE', metadata: { email: 'nadie@lucy.local', reason: 'UNKNOWN_USER' } }),
    );
  });

  it('incrementa el contador de intentos fallidos', async () => {
    prisma.users.push(buildUser({ passwordHash, failedLoginAttempts: 2 }));

    await expect(service.login('estudiante@lucy.local', 'incorrecta', meta)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(prisma.users[0]?.failedLoginAttempts).toBe(3);
    expect(prisma.users[0]?.lockedUntil).toBeNull();
  });

  it('bloquea la cuenta al quinto intento fallido', async () => {
    prisma.users.push(buildUser({ passwordHash, failedLoginAttempts: 4 }));

    await expect(service.login('estudiante@lucy.local', 'incorrecta', meta)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(prisma.users[0]?.failedLoginAttempts).toBe(0);
    expect(prisma.users[0]?.lockedUntil).toBeInstanceOf(Date);
    expect(prisma.users[0]?.lockedUntil!.getTime()).toBeGreaterThan(Date.now());
  });

  it('rechaza el ingreso mientras la cuenta está bloqueada', async () => {
    prisma.users.push(
      buildUser({ passwordHash, lockedUntil: new Date(Date.now() + 10 * 60_000) }),
    );

    await expect(
      service.login('estudiante@lucy.local', 'ClaveSegura2026!', meta),
    ).rejects.toMatchObject({ response: { code: 'ACCOUNT_LOCKED' } });
    expect(prisma.sessions).toHaveLength(0);
  });

  it('exige MFA cuando el usuario lo tiene activado', async () => {
    prisma.users.push(
      buildUser({ passwordHash, mfaEnabled: true, mfaSecretEncrypted: 'cifrado' }),
    );

    const outcome = await service.login('estudiante@lucy.local', 'ClaveSegura2026!', meta);

    expect(outcome.status).toBe('MFA_REQUIRED');
    expect(outcome.challengeToken).toBeTruthy();
    expect(outcome.tokens).toBeUndefined();
    expect(prisma.sessions).toHaveLength(0);
  });

  it('rota el refresh token y actualiza la actividad', async () => {
    prisma.users.push(buildUser({ passwordHash }));
    const login = await service.login('estudiante@lucy.local', 'ClaveSegura2026!', meta);
    const originalRefresh = login.tokens!.refreshToken;
    const originalHash = hashRefreshToken(originalRefresh);

    const rotated = await service.refresh(originalRefresh, meta);

    expect(rotated.refreshToken).not.toBe(originalRefresh);
    expect(prisma.sessions[0]?.refreshTokenHash).not.toBe(originalHash);
    expect(prisma.sessions[0]?.refreshTokenHash).toBe(hashRefreshToken(rotated.refreshToken));
    expect(rotated.user.personId).toBe('person-1');
  });

  it('revoca la sesión cuando supera la inactividad', async () => {
    prisma.users.push(buildUser({ passwordHash }));
    const login = await service.login('estudiante@lucy.local', 'ClaveSegura2026!', meta);
    prisma.sessions[0]!.lastActivityAt = new Date(Date.now() - 31 * 60_000);

    await expect(service.refresh(login.tokens!.refreshToken, meta)).rejects.toMatchObject({
      response: { code: 'SESSION_EXPIRED' },
    });
    expect(prisma.sessions[0]?.revokedAt).toBeInstanceOf(Date);
  });

  it('rechaza un refresh token desconocido', async () => {
    await expect(service.refresh('token-invalido', meta)).rejects.toMatchObject({
      response: { code: 'INVALID_REFRESH_TOKEN' },
    });
  });
});
