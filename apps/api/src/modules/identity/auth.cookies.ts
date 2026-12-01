import type { FastifyReply } from 'fastify';
import { ACCESS_COOKIE, REFRESH_COOKIE, type SessionTokens } from './auth.types';

const REFRESH_PATH = '/api/v1/auth';

function isSecure(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function setAuthCookies(reply: FastifyReply, tokens: SessionTokens): void {
  const accessMaxAge = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);
  const refreshMaxAge = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7) * 24 * 60 * 60;

  reply.setCookie(ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure(),
    path: '/',
    maxAge: accessMaxAge,
  });

  reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure(),
    path: REFRESH_PATH,
    maxAge: refreshMaxAge,
  });
}

export function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE, { path: '/' });
  reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
}
