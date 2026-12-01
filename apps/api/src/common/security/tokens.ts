import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  roles: string[];
  type: 'access';
}

export interface ChallengeTokenPayload {
  sub: string;
  type: 'mfa';
}

interface RawAccessClaims {
  sub?: string;
  sid?: unknown;
  roles?: unknown;
  type?: unknown;
}

interface RawChallengeClaims {
  sub?: string;
  type?: unknown;
}

export async function signAccessToken(
  payload: Omit<AccessTokenPayload, 'type'>,
  secret: string,
  ttlSeconds: number,
): Promise<string> {
  return jwt.sign(
    { sid: payload.sid, roles: payload.roles, type: 'access' },
    secret,
    { algorithm: 'HS256', subject: payload.sub, expiresIn: ttlSeconds },
  );
}

export async function verifyAccessToken(
  token: string,
  secret: string,
): Promise<AccessTokenPayload> {
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] }) as RawAccessClaims;
  if (claims.type !== 'access' || typeof claims.sub !== 'string') {
    throw new Error('Token de acceso inválido.');
  }
  return {
    sub: claims.sub,
    sid: String(claims.sid ?? ''),
    roles: Array.isArray(claims.roles) ? claims.roles.map(String) : [],
    type: 'access',
  };
}

export async function signChallengeToken(
  userId: string,
  secret: string,
  ttlSeconds = 300,
): Promise<string> {
  return jwt.sign({ type: 'mfa' }, secret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: ttlSeconds,
  });
}

export async function verifyChallengeToken(
  token: string,
  secret: string,
): Promise<ChallengeTokenPayload> {
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] }) as RawChallengeClaims;
  if (claims.type !== 'mfa' || typeof claims.sub !== 'string') {
    throw new Error('Token de desafío inválido.');
  }
  return { sub: claims.sub, type: 'mfa' };
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}
