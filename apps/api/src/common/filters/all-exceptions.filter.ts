import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';

interface DomainErrorLike {
  name: string;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

const DOMAIN_STATUS: Record<string, number> = {
  GROUP_NOT_OPEN: HttpStatus.CONFLICT,
  GROUP_FULL: HttpStatus.CONFLICT,
  DUPLICATE_ACTIVE_ENROLLMENT: HttpStatus.CONFLICT,
  ENROLLMENT_NOT_ACTIVE: HttpStatus.CONFLICT,
  WITHDRAWAL_NOT_ALLOWED: HttpStatus.CONFLICT,
  OCCUPIED_COUNT_UNDERFLOW: HttpStatus.CONFLICT,
  ATTENDANCE_EDIT_WINDOW_CLOSED: HttpStatus.CONFLICT,
  ATTENDANCE_REASON_REQUIRED: HttpStatus.CONFLICT,
  EVALUATION_ALREADY_PUBLISHED: HttpStatus.CONFLICT,
  PUBLISHED_EVALUATION_REQUIRES_REASON: HttpStatus.CONFLICT,
  CAPACITY_BELOW_OCCUPANCY: HttpStatus.CONFLICT,
  EDUCATOR_SCHEDULE_CONFLICT: HttpStatus.CONFLICT,
  GROUP_CODE_TAKEN: HttpStatus.CONFLICT,
  PROGRAM_CODE_TAKEN: HttpStatus.CONFLICT,
  PERIOD_NAME_TAKEN: HttpStatus.CONFLICT,
  PERIOD_NOT_OPEN: HttpStatus.CONFLICT,
  INVALID_SCHEDULE: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_PERIOD_RANGE: HttpStatus.UNPROCESSABLE_ENTITY,
  PROGRAM_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  PERIOD_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  GROUP_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_CAPACITY: HttpStatus.UNPROCESSABLE_ENTITY,
  INDICATOR_INACTIVE: HttpStatus.UNPROCESSABLE_ENTITY,
  INDICATOR_PROGRAM_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  SCALE_LEVEL_MISMATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  ENROLLMENT_NOT_IN_GROUP: HttpStatus.UNPROCESSABLE_ENTITY,
  DUPLICATE_ATTENDANCE_IN_BATCH: HttpStatus.UNPROCESSABLE_ENTITY,
  EDUCATOR_NOT_ASSIGNED: HttpStatus.FORBIDDEN,
};

function isDomainError(exception: unknown): exception is DomainErrorLike {
  if (!(exception instanceof Error)) return false;
  const candidate = exception as Error & { code?: unknown };
  return candidate.name === 'DomainError' && typeof candidate.code === 'string';
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const reply = host.switchToHttp().getResponse<FastifyReply>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === 'string') {
        reply.status(status).send({
          code: HttpStatus[status] ?? 'ERROR',
          message: response,
        });
      } else {
        reply.status(status).send(response);
      }
      return;
    }

    if (isDomainError(exception)) {
      const status = DOMAIN_STATUS[exception.code] ?? HttpStatus.BAD_REQUEST;
      reply.status(status).send({
        code: exception.code,
        message: exception.message,
        details: exception.details,
      });
      return;
    }

    this.logger.error(exception);
    reply.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    });
  }
}
