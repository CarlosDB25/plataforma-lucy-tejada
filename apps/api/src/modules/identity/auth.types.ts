import type { RoleCode } from '@prisma/client';
import type { FastifyRequest } from 'fastify';

export const ACCESS_COOKIE = 'lucy_access';
export const REFRESH_COOKIE = 'lucy_refresh';

export interface RequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuthenticatedUser {
  id: string;
  personId: string;
  sessionId: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
  permissions: string[];
  mfaEnabled: boolean;
  mustChangePassword: boolean;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginOutcome {
  status: 'AUTHENTICATED' | 'MFA_REQUIRED' | 'PASSWORD_CHANGE_REQUIRED';
  challengeToken?: string;
  user?: {
    id: string;
    email: string;
    displayName: string;
    roles: RoleCode[];
  };
  tokens?: SessionTokens;
}

export type RequestWithUser = FastifyRequest & { user?: AuthenticatedUser };
