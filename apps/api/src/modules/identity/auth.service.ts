import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RoleCode } from '@prisma/client';
import { authenticator } from 'otplib';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { decryptSecret, encryptSecret } from '../../common/security/encryption';
import { hashPassword, verifyPassword } from '../../common/security/password';
import {
  generateOpaqueToken,
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
  signChallengeToken,
  verifyChallengeToken,
} from '../../common/security/tokens';
import type {
  AuthenticatedUser,
  LoginOutcome,
  RequestMeta,
  SessionTokens,
} from './auth.types';

const MFA_ISSUER = 'Centro Cultural Lucy Tejada';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  private get accessSecret(): string {
    return this.config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret-change-me-32-chars');
  }

  private get accessTtlSeconds(): number {
    return Number(this.config.get('JWT_ACCESS_TTL_SECONDS', 900));
  }

  private get refreshTtlDays(): number {
    return Number(this.config.get('JWT_REFRESH_TTL_DAYS', 7));
  }

  private get inactivityMinutes(): number {
    return Number(this.config.get('SESSION_INACTIVITY_MINUTES', 30));
  }

  private get maxFailedAttempts(): number {
    return Number(this.config.get('AUTH_MAX_FAILED_ATTEMPTS', 5));
  }

  private get lockMinutes(): number {
    return Number(this.config.get('AUTH_LOCK_MINUTES', 15));
  }

  private get encryptionKey(): string {
    return this.config.get<string>('APP_ENCRYPTION_KEY', '');
  }

  private get mfaRequiredRoles(): string[] {
    return this.config
      .get<string>('AUTH_MFA_REQUIRED_ROLES', 'EDUCATOR,ADMIN')
      .split(',')
      .map((role) => role.trim())
      .filter(Boolean);
  }

  async login(email: string, password: string, meta: RequestMeta): Promise<LoginOutcome> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        person: true,
        roles: { include: { role: true } },
      },
    });

    if (!user) {
      await this.audit.record({
        eventType: 'auth.login',
        action: 'LOGIN',
        result: 'FAILURE',
        metadata: { email: normalizedEmail, reason: 'UNKNOWN_USER' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
      });
    }

    if (user.status !== 'ACTIVE') {
      await this.audit.record({
        eventType: 'auth.login',
        actorUserId: user.id,
        action: 'LOGIN',
        result: 'DENIED',
        metadata: { reason: 'ACCOUNT_NOT_ACTIVE', status: user.status },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new ForbiddenException({
        code: 'ACCOUNT_NOT_ACTIVE',
        message: 'La cuenta no está activa. Contacta al centro.',
      });
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      await this.audit.record({
        eventType: 'auth.login',
        actorUserId: user.id,
        action: 'LOGIN',
        result: 'DENIED',
        metadata: { reason: 'ACCOUNT_LOCKED', lockedUntil: user.lockedUntil.toISOString() },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new ForbiddenException({
        code: 'ACCOUNT_LOCKED',
        message: 'La cuenta está bloqueada temporalmente por intentos fallidos.',
        details: { lockedUntil: user.lockedUntil.toISOString() },
      });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= this.maxFailedAttempts;
      const lockedUntil = shouldLock ? new Date(now.getTime() + this.lockMinutes * 60_000) : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: shouldLock ? 0 : attempts, lockedUntil },
      });

      await this.audit.record({
        eventType: 'auth.login',
        actorUserId: user.id,
        action: 'LOGIN',
        result: 'FAILURE',
        metadata: {
          reason: 'INVALID_PASSWORD',
          attempts: shouldLock ? this.maxFailedAttempts : attempts,
          locked: shouldLock,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Correo o contraseña incorrectos.',
      });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
    });

    const roles = user.roles.map((userRole) => userRole.role.code);
    const mfaRequired =
      user.mfaEnabled ||
      roles.some((role) => this.mfaRequiredRoles.includes(role));

    if (mfaRequired) {
      if (!user.mfaEnabled) {
        // Rol obligado a MFA pero aún sin configurar: se permite entrar para configurarlo.
        const tokens = await this.createSession(user.id, roles, meta);
        await this.audit.record({
          eventType: 'auth.login',
          actorUserId: user.id,
          action: 'LOGIN',
          result: 'SUCCESS',
          metadata: { mfaEnrollmentRequired: true },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return {
          status: user.mustChangePassword ? 'PASSWORD_CHANGE_REQUIRED' : 'AUTHENTICATED',
          tokens,
          user: this.publicUser(user, roles),
        };
      }

      const challengeToken = await signChallengeToken(user.id, this.accessSecret);
      return { status: 'MFA_REQUIRED', challengeToken };
    }

    const tokens = await this.createSession(user.id, roles, meta);
    await this.audit.record({
      eventType: 'auth.login',
      actorUserId: user.id,
      action: 'LOGIN',
      result: 'SUCCESS',
      metadata: { mfa: false },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      status: user.mustChangePassword ? 'PASSWORD_CHANGE_REQUIRED' : 'AUTHENTICATED',
      tokens,
      user: this.publicUser(user, roles),
    };
  }

  async verifyMfa(
    challengeToken: string,
    code: string,
    meta: RequestMeta,
  ): Promise<LoginOutcome> {
    let userId: string;
    try {
      userId = (await verifyChallengeToken(challengeToken, this.accessSecret)).sub;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_CHALLENGE',
        message: 'El desafío de verificación expiró. Inicia sesión de nuevo.',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        person: true,
        roles: { include: { role: true } },
      },
    });

    if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new UnauthorizedException({
        code: 'MFA_NOT_CONFIGURED',
        message: 'La verificación en dos pasos no está configurada.',
      });
    }

    const secret = decryptSecret(user.mfaSecretEncrypted, this.encryptionKey);
    const valid = authenticator.verify({ token: code, secret });

    if (!valid) {
      await this.audit.record({
        eventType: 'auth.mfa',
        actorUserId: user.id,
        action: 'MFA_VERIFY',
        result: 'FAILURE',
        metadata: { reason: 'INVALID_CODE' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException({
        code: 'INVALID_MFA_CODE',
        message: 'El código de verificación no es válido.',
      });
    }

    const roles = user.roles.map((userRole) => userRole.role.code);
    const tokens = await this.createSession(user.id, roles, meta);

    await this.audit.record({
      eventType: 'auth.login',
      actorUserId: user.id,
      action: 'LOGIN',
      result: 'SUCCESS',
      metadata: { mfa: true },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      status: user.mustChangePassword ? 'PASSWORD_CHANGE_REQUIRED' : 'AUTHENTICATED',
      tokens,
      user: this.publicUser(user, roles),
    };
  }

  async refresh(refreshToken: string, meta: RequestMeta): Promise<SessionTokens & { user: AuthenticatedUser }> {
    const tokenHash = hashRefreshToken(refreshToken);
    const session = await this.prisma.authSession.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          include: {
            person: true,
            roles: {
              include: {
                role: { include: { permissions: { include: { permission: true } } } },
              },
            },
          },
        },
      },
    });

    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'La sesión expiró. Inicia sesión de nuevo.',
      });
    }

    const inactivityLimit = new Date(now.getTime() - this.inactivityMinutes * 60_000);
    if (session.lastActivityAt < inactivityLimit) {
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'La sesión expiró por inactividad. Inicia sesión de nuevo.',
      });
    }

    const roles = session.user.roles.map((userRole) => userRole.role.code);
    const permissions = session.user.roles.flatMap((userRole) =>
      userRole.role.permissions.map((rolePermission) => rolePermission.permission.code),
    );

    const newRefreshToken = generateRefreshToken();
    const expiresAt = new Date(now.getTime() + this.refreshTtlDays * 24 * 60 * 60 * 1000);

    await this.prisma.authSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: hashRefreshToken(newRefreshToken),
        lastActivityAt: now,
        expiresAt,
        ipAddress: meta.ipAddress ?? session.ipAddress,
        userAgent: meta.userAgent ?? session.userAgent,
      },
    });

    const accessToken = await signAccessToken(
      { sub: session.user.id, sid: session.id, roles },
      this.accessSecret,
      this.accessTtlSeconds,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: session.user.id,
        personId: session.user.personId,
        sessionId: session.id,
        email: session.user.email,
        displayName: this.displayName(session.user.person),
        roles,
        permissions,
        mfaEnabled: session.user.mfaEnabled,
        mustChangePassword: session.user.mustChangePassword,
      },
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = hashRefreshToken(refreshToken);
    await this.prisma.authSession.updateMany({
      where: { refreshTokenHash: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    meta: RequestMeta,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const valid = await verifyPassword(user.passwordHash, currentPassword);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'La contraseña actual no es correcta.',
      });
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(newPassword),
        passwordAlgorithm: 'argon2id',
        passwordChangedAt: new Date(),
        mustChangePassword: false,
      },
    });

    await this.audit.record({
      eventType: 'auth.password_changed',
      actorUserId: userId,
      action: 'CHANGE_PASSWORD',
      result: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async requestPasswordReset(email: string, meta: RequestMeta): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { person: true },
    });

    // Respuesta genérica para no revelar si el correo existe.
    if (!user || user.status !== 'ACTIVE') return;

    const token = generateOpaqueToken();
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    await this.prisma.outboxEvent.create({
      data: {
        eventType: 'user.password_reset',
        aggregateType: 'User',
        aggregateId: user.id,
        payload: {
          email: user.email,
          displayName: this.displayName(user.person),
          token,
          expiresAt: expiresAt.toISOString(),
        },
      },
    });

    await this.audit.record({
      eventType: 'auth.password_reset_requested',
      actorUserId: user.id,
      action: 'REQUEST_PASSWORD_RESET',
      result: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async resetPassword(token: string, newPassword: string, meta: RequestMeta): Promise<void> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new UnauthorizedException({
        code: 'INVALID_RESET_TOKEN',
        message: 'El enlace de recuperación expiró o no es válido.',
      });
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: await hashPassword(newPassword),
          passwordAlgorithm: 'argon2id',
          passwordChangedAt: new Date(),
          mustChangePassword: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.authSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.audit.record({
      eventType: 'auth.password_reset',
      actorUserId: record.userId,
      action: 'RESET_PASSWORD',
      result: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async setupMfa(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, MFA_ISSUER, secret);

    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaSecretEncrypted: encryptSecret(secret, this.encryptionKey), mfaEnabled: false },
    });

    return { secret, otpauthUrl };
  }

  async enableMfa(userId: string, code: string, meta: RequestMeta): Promise<{ recoveryCodes: string[] }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecretEncrypted) {
      throw new ForbiddenException({
        code: 'MFA_SETUP_REQUIRED',
        message: 'Primero debes iniciar la configuración de MFA.',
      });
    }

    const secret = decryptSecret(user.mfaSecretEncrypted, this.encryptionKey);
    if (!authenticator.verify({ token: code, secret })) {
      throw new UnauthorizedException({
        code: 'INVALID_MFA_CODE',
        message: 'El código de verificación no es válido.',
      });
    }

    const recoveryCodes = Array.from({ length: 10 }, () =>
      generateOpaqueToken().slice(0, 10).toUpperCase(),
    );

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: true },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.createMany({
        data: recoveryCodes.map((code) => ({
          userId,
          codeHash: createHash('sha256').update(code).digest('hex'),
        })),
      }),
    ]);

    await this.audit.record({
      eventType: 'auth.mfa_enabled',
      actorUserId: userId,
      action: 'ENABLE_MFA',
      result: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { recoveryCodes };
  }

  async disableMfa(userId: string, password: string, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'La contraseña no es correcta.',
      });
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: false, mfaSecretEncrypted: null },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
    ]);

    await this.audit.record({
      eventType: 'auth.mfa_disabled',
      actorUserId: userId,
      action: 'DISABLE_MFA',
      result: 'SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  private async createSession(
    userId: string,
    roles: RoleCode[],
    meta: RequestMeta,
  ): Promise<SessionTokens> {
    const now = new Date();
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(now.getTime() + this.refreshTtlDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.authSession.create({
      data: {
        userId,
        refreshTokenHash: hashRefreshToken(refreshToken),
        lastActivityAt: now,
        expiresAt,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      },
    });

    const accessToken = await signAccessToken(
      { sub: userId, sid: session.id, roles },
      this.accessSecret,
      this.accessTtlSeconds,
    );

    return { accessToken, refreshToken };
  }

  private publicUser(
    user: {
      id: string;
      email: string;
      person: { firstName: string; lastName: string };
    },
    roles: RoleCode[],
  ) {
    return {
      id: user.id,
      email: user.email,
      displayName: this.displayName(user.person),
      roles,
    };
  }

  private displayName(person: { firstName: string; lastName: string }): string {
    return `${person.firstName} ${person.lastName}`.trim();
  }
}
