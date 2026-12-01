import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OWNER_PARAM_KEY } from './auth.decorators';
import type { RequestWithUser } from './auth.types';

/**
 * Verifica que el usuario autenticado sea el dueño del recurso identificado
 * por el parámetro de ruta marcado con `@OwnerParam('...')`.
 *
 * Reglas:
 * - Sin `@OwnerParam`, no aplica y deja pasar.
 * - `ADMIN` siempre pasa (acceso administrativo).
 * - El resto pasa solo si el parámetro coincide con su `id` o su `personId`.
 */
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const param = this.reflector.getAllAndOverride<string>(OWNER_PARAM_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!param) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Debes iniciar sesión.',
      });
    }

    if (user.roles.includes('ADMIN')) return true;

    const value = request.params?.[param as keyof typeof request.params];
    if (value && (value === user.id || value === user.personId)) return true;

    throw new ForbiddenException({
      code: 'NOT_RESOURCE_OWNER',
      message: 'No tienes acceso a la información de otra persona.',
    });
  }
}
