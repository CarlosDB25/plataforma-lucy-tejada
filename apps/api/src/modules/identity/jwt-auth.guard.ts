import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { RoleCode } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { verifyAccessToken } from '../../common/security/tokens';
import { AuditService } from '../audit/audit.service';
import { IS_PUBLIC_KEY } from './auth.decorators';
import { ACCESS_COOKIE, type RequestWithUser } from './auth.types';

const PASSWORD_CHANGE_ALLOWED = [
  '/auth/me',
  '/auth/logout',
  '/auth/change-password',
  '/auth/mfa/setup',
  '/auth/mfa/enable',
];

const MFA_SETUP_ALLOWED = [
  '/auth/me',
  '/auth/logout',
  '/auth/change-password',
  '/auth/mfa/setup',
  '/auth/mfa/enable',
  '/auth/mfa/disable',
];

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = request.cookies?.[ACCESS_COOKIE];

    if (!token) {
      await this.deny(request, 'MISSING_ACCESS_TOKEN');
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Debes iniciar sesión.',
      });
    }

    let payload;
    try {
      payload = await verifyAccessToken(
        token,
        this.config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret-change-me-32-chars'),
      );
    } catch {
      await this.deny(request, 'INVALID_ACCESS_TOKEN');
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'La sesión no es válida. Inicia sesión de nuevo.',
      });
    }

    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.sid },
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
      await this.deny(request, 'SESSION_NOT_FOUND_OR_REVOKED');
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'La sesión expiró. Inicia sesión de nuevo.',
      });
    }

    const inactivityMinutes = Number(
      this.config.get('SESSION_INACTIVITY_MINUTES', 30),
    );
    const inactivityLimit = new Date(now.getTime() - inactivityMinutes * 60_000);
    if (session.lastActivityAt < inactivityLimit) {
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { revokedAt: now },
      });
      await this.deny(request, 'SESSION_INACTIVITY');
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'La sesión expiró por inactividad. Inicia sesión de nuevo.',
      });
    }

    if (session.user.status !== 'ACTIVE') {
      await this.deny(request, 'ACCOUNT_NOT_ACTIVE');
      throw new ForbiddenException({
        code: 'ACCOUNT_NOT_ACTIVE',
        message: 'La cuenta no está activa.',
      });
    }

    const roles = session.user.roles.map(
      (userRole) => userRole.role.code,
    ) as RoleCode[];
    const permissions = session.user.roles.flatMap((userRole) =>
      userRole.role.permissions.map((rolePermission) => rolePermission.permission.code),
    );

    request.user = {
      id: session.user.id,
      personId: session.user.personId,
      sessionId: session.id,
      email: session.user.email,
      displayName: `${session.user.person.firstName} ${session.user.person.lastName}`.trim(),
      roles,
      permissions,
      mfaEnabled: session.user.mfaEnabled,
      mustChangePassword: session.user.mustChangePassword,
    };

    const path = request.url.split('?')[0] ?? '';
    if (
      session.user.mustChangePassword &&
      !PASSWORD_CHANGE_ALLOWED.some((allowed) => path.endsWith(allowed))
    ) {
      throw new ForbiddenException({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Debes cambiar la contraseña temporal antes de continuar.',
      });
    }

    const mfaRequiredRoles = this.config
      .get<string>('AUTH_MFA_REQUIRED_ROLES', 'EDUCATOR,ADMIN')
      .split(',')
      .map((role) => role.trim())
      .filter(Boolean);
    const mfaRequired =
      roles.some((role) => mfaRequiredRoles.includes(role)) && !session.user.mfaEnabled;

    if (mfaRequired && !MFA_SETUP_ALLOWED.some((allowed) => path.endsWith(allowed))) {
      throw new ForbiddenException({
        code: 'MFA_SETUP_REQUIRED',
        message: 'Debes configurar la verificación en dos pasos antes de continuar.',
      });
    }

    await this.prisma.authSession.update({
      where: { id: session.id },
      data: { lastActivityAt: now },
    });

    return true;
  }

  private async deny(request: RequestWithUser, reason: string): Promise<void> {
    await this.audit.record({
      eventType: 'auth.access_denied',
      action: 'ACCESS',
      result: 'DENIED',
      metadata: { reason, path: request.url.split('?')[0] ?? '' },
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
