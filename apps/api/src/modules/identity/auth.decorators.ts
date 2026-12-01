import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { RoleCode } from '@prisma/client';
import type { RequestWithUser } from './auth.types';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';
export const OWNER_PARAM_KEY = 'ownerParam';

/**
 * Marca el parámetro de ruta que identifica al dueño del recurso.
 * `OwnershipGuard` permite el acceso si el valor coincide con el `id` o el
 * `personId` del usuario autenticado, o si el usuario es ADMIN.
 */
export const OwnerParam = (param: string) => SetMetadata(OWNER_PARAM_KEY, param);

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);

export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    return request.user;
  },
);
