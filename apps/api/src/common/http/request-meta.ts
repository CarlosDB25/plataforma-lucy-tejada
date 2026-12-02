import type { FastifyRequest } from 'fastify';

export function requestMeta(request: FastifyRequest): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  return {
    ipAddress: request.ip ?? null,
    userAgent: request.headers['user-agent'] ?? null,
  };
}
