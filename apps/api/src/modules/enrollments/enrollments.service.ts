import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EnrollmentStatus as PrismaEnrollmentStatus,
  GroupStatus as PrismaGroupStatus,
  Prisma,
  RoleCode,
  type Guardian,
  type Person,
} from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import {
  DomainError,
  evaluateEnrollment,
  evaluateWithdrawal,
  type EnrollmentSnapshot,
  type GroupSnapshot,
  type GroupStatus,
} from '@lucy/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { encryptSecret } from '../../common/security/encryption';
import { hashPassword } from '../../common/security/password';
import { generateOpaqueToken } from '../../common/security/tokens';
import { requestMeta } from '../../common/http/request-meta';
import { ConsentsService } from '../legal/consents.service';
import type { EnrollmentCreateBody, EnrollmentQuery } from './enrollments.schemas';

interface LockedGroupRow {
  id: string;
  programId: string;
  periodId: string;
  maxCapacity: number;
  occupiedCount: number;
  status: string;
  programName: string;
  groupCode: string;
}

function isP2002(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

function ageAt(birthDate: Date, now: Date): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function toSnapshot(row: {
  id: string;
  studentId: string;
  programId: string;
  periodId: string;
  groupId: string;
  status: PrismaEnrollmentStatus;
}): EnrollmentSnapshot {
  return {
    id: row.id,
    studentId: row.studentId,
    programId: row.programId,
    periodId: row.periodId,
    groupId: row.groupId,
    status: row.status,
  };
}

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly consents: ConsentsService,
    private readonly config: ConfigService,
  ) {}

  private response(enrollment: {
    id: string;
    status: PrismaEnrollmentStatus;
    studentId: string;
    programId: string;
    periodId: string;
    groupId: string;
  }) {
    return {
      id: enrollment.id,
      status: enrollment.status,
      studentId: enrollment.studentId,
      programId: enrollment.programId,
      periodId: enrollment.periodId,
      groupId: enrollment.groupId,
      message:
        enrollment.status === 'MATRICULADO'
          ? 'Inscripción confirmada. La matrícula quedó registrada.'
          : 'Inscripción recibida. El centro confirmará la matrícula.',
    };
  }

  async createPublic(input: EnrollmentCreateBody, request: FastifyRequest) {
    const existing = await this.prisma.enrollment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) return this.response(existing);

    const now = new Date();
    const studentBirthDate = parseDateOnly(input.student.birthDate);
    const isMinor = ageAt(studentBirthDate, now) < 18;

    if (isMinor && !input.guardian) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Para estudiantes menores de edad el acudiente es obligatorio.',
      });
    }
    if (isMinor && !input.consents.guardianAuthorizationAccepted) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'El acudiente debe autorizar el tratamiento de los datos del menor.',
      });
    }

    const temporaryPassword = `Lucy${now.getFullYear()}!${generateOpaqueToken().slice(0, 8)}`;
    const temporaryPasswordHash = await hashPassword(temporaryPassword);
    const meta = requestMeta(request);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const already = await tx.enrollment.findUnique({
            where: { idempotencyKey: input.idempotencyKey },
          });
          if (already) return this.response(already);

          const groupRows = await tx.$queryRaw<LockedGroupRow[]>`
            SELECT g.id,
                   g."programId",
                   g."periodId",
                   g."maxCapacity",
                   g."occupiedCount",
                   g.status::text AS status,
                   p.name AS "programName",
                   g.code AS "groupCode"
            FROM groups g
            JOIN programs p ON p.id = g."programId"
            WHERE g.id = ${input.groupId}::uuid
            FOR UPDATE OF g
          `;
          const lockedGroup = groupRows[0];
          if (!lockedGroup) {
            throw new NotFoundException({
              code: 'NOT_FOUND',
              message: 'El grupo solicitado no existe.',
            });
          }

          const studentPerson = await tx.person.upsert({
            where: { documentNumber: input.student.documentNumber },
            update: {
              firstName: input.student.firstName,
              middleName: input.student.middleName ?? null,
              lastName: input.student.lastName,
              secondLastName: input.student.secondLastName ?? null,
              birthDate: studentBirthDate,
              gender: input.student.gender,
              email: input.student.email.trim().toLowerCase(),
              phone: input.student.phone,
              address: input.student.address,
              neighborhood: input.student.neighborhood,
              city: input.student.city,
              department: input.student.department,
              country: input.student.country,
            },
            create: {
              documentType: input.student.documentType,
              documentNumber: input.student.documentNumber,
              firstName: input.student.firstName,
              middleName: input.student.middleName ?? null,
              lastName: input.student.lastName,
              secondLastName: input.student.secondLastName ?? null,
              birthDate: studentBirthDate,
              gender: input.student.gender,
              email: input.student.email.trim().toLowerCase(),
              phone: input.student.phone,
              address: input.student.address,
              neighborhood: input.student.neighborhood,
              city: input.student.city,
              department: input.student.department,
              country: input.student.country,
            },
          });

          const student = await tx.student.upsert({
            where: { personId: studentPerson.id },
            update: {},
            create: { personId: studentPerson.id },
          });

          let guardianPerson: Person | null = null;
          let guardian: Guardian | null = null;
          if (input.guardian) {
            guardianPerson = await tx.person.upsert({
              where: { documentNumber: input.guardian.documentNumber },
              update: {
                firstName: input.guardian.firstName,
                lastName: input.guardian.lastName,
                birthDate: parseDateOnly(input.guardian.birthDate),
                email: input.guardian.email.trim().toLowerCase(),
                phone: input.guardian.phone,
              },
              create: {
                documentType: input.guardian.documentType,
                documentNumber: input.guardian.documentNumber,
                firstName: input.guardian.firstName,
                lastName: input.guardian.lastName,
                birthDate: parseDateOnly(input.guardian.birthDate),
                gender: 'PREFER_NOT_TO_SAY',
                email: input.guardian.email.trim().toLowerCase(),
                phone: input.guardian.phone,
                address: input.student.address,
                neighborhood: input.student.neighborhood,
                city: input.student.city,
                department: input.student.department,
                country: input.student.country,
              },
            });
            guardian = await tx.guardian.upsert({
              where: { personId: guardianPerson.id },
              update: {},
              create: { personId: guardianPerson.id },
            });
          }

          const consentResult = await this.consents.recordEnrollmentConsents(tx, {
            studentPersonId: studentPerson.id,
            guardianPersonId: guardianPerson?.id ?? null,
            privacyNoticeVersion: input.consents.privacyNoticeVersion,
            termsVersion: input.consents.termsVersion,
            guardianAuthorizationAccepted: input.consents.guardianAuthorizationAccepted,
            evidence: {
              ...meta,
              source: 'public_enrollment',
              idempotencyKey: input.idempotencyKey,
            },
          });

          if (guardian && guardianPerson && input.guardian) {
            await tx.studentGuardian.upsert({
              where: {
                studentId_guardianId: {
                  studentId: student.id,
                  guardianId: guardian.id,
                },
              },
              update: {
                relationship: input.guardian.relationship,
                isPrimary: true,
                status: 'ACTIVE',
                authorizationConsentId: consentResult.guardianAuthorizationConsentId,
              },
              create: {
                studentId: student.id,
                guardianId: guardian.id,
                relationship: input.guardian.relationship,
                isPrimary: true,
                authorizationConsentId: consentResult.guardianAuthorizationConsentId,
              },
            });
          }

          const existingEnrollments = await tx.enrollment.findMany({
            where: {
              studentId: student.id,
              programId: input.programId,
              periodId: input.periodId,
              status: { in: ['PREINSCRITO', 'MATRICULADO'] },
            },
            select: {
              id: true,
              studentId: true,
              programId: true,
              periodId: true,
              groupId: true,
              status: true,
            },
          });

          const setting = await tx.setting.findUnique({
            where: { key: 'enrollment.autoConfirm' },
          });
          const autoConfirm = !(setting && setting.value === false);

          const groupSnapshot: GroupSnapshot = {
            id: lockedGroup.id,
            programId: lockedGroup.programId,
            periodId: lockedGroup.periodId,
            maxCapacity: lockedGroup.maxCapacity,
            occupiedCount: lockedGroup.occupiedCount,
            status: lockedGroup.status as GroupStatus,
          };

          const decision = evaluateEnrollment({
            request: {
              studentId: student.id,
              programId: input.programId,
              periodId: input.periodId,
              groupId: input.groupId,
            },
            group: groupSnapshot,
            existingEnrollments: existingEnrollments.map(toSnapshot),
            targetStatus: autoConfirm ? 'MATRICULADO' : 'PREINSCRITO',
          });
          if (!decision.ok) throw decision.error;

          const enrollment = await tx.enrollment.create({
            data: {
              id: decision.value.enrollment.id,
              studentId: student.id,
              programId: input.programId,
              periodId: input.periodId,
              groupId: input.groupId,
              status: decision.value.enrollment.status as PrismaEnrollmentStatus,
              confirmedAt: autoConfirm ? now : null,
              idempotencyKey: input.idempotencyKey,
            },
          });

          await tx.group.update({
            where: { id: lockedGroup.id },
            data: {
              occupiedCount: decision.value.group.occupiedCount,
              status: decision.value.group.status as PrismaGroupStatus,
            },
          });

          const accountPerson = isMinor && guardianPerson ? guardianPerson : studentPerson;
          const accountRole = isMinor ? RoleCode.GUARDIAN : RoleCode.STUDENT;
          const existingUser = await tx.user.findUnique({
            where: { email: accountPerson.email },
          });
          let createdUserId: string | null = null;
          if (!existingUser) {
            const user = await tx.user.create({
              data: {
                personId: accountPerson.id,
                email: accountPerson.email,
                passwordHash: temporaryPasswordHash,
                mustChangePassword: true,
              },
            });
            const role = await tx.role.findUnique({ where: { code: accountRole } });
            if (role) {
              await tx.userRole.create({ data: { userId: user.id, roleId: role.id } });
            }
            createdUserId = user.id;
          }

          const contactEmail = accountPerson.email;
          const studentName =
            `${studentPerson.firstName} ${studentPerson.lastName}`.trim();
          await tx.outboxEvent.create({
            data: {
              eventType: autoConfirm ? 'enrollment.confirmed' : 'enrollment.preinscribed',
              aggregateType: 'Enrollment',
              aggregateId: enrollment.id,
              payload: {
                email: contactEmail,
                studentName,
                programName: lockedGroup.programName,
                groupCode: lockedGroup.groupCode,
              } as Prisma.InputJsonValue,
            },
          });

          if (createdUserId) {
            const encryptionKey = this.config.get<string>('APP_ENCRYPTION_KEY', '');
            await tx.outboxEvent.create({
              data: {
                eventType: 'user.credentials',
                aggregateType: 'User',
                aggregateId: createdUserId,
                payload: {
                  email: contactEmail,
                  displayName: studentName,
                } as Prisma.InputJsonValue,
                secretCiphertext: encryptionKey
                  ? encryptSecret(temporaryPassword, encryptionKey)
                  : null,
              },
            });
          }

          await this.audit.record(
            {
              eventType: 'enrollment.created',
              action: 'CREATE',
              entityType: 'Enrollment',
              entityId: enrollment.id,
              result: 'SUCCESS',
              metadata: {
                programId: input.programId,
                groupId: input.groupId,
                status: enrollment.status,
                isMinor,
                autoConfirm,
              },
              ...meta,
            },
            tx,
          );

          return this.response(enrollment);
        },
        { timeout: 20_000 },
      );
    } catch (error) {
      if (error instanceof DomainError) throw error;
      if (isP2002(error)) {
        const byKey = await this.prisma.enrollment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (byKey) return this.response(byKey);
        throw new DomainError(
          'DUPLICATE_ACTIVE_ENROLLMENT',
          'El estudiante ya tiene una matrícula activa en este programa y periodo.',
        );
      }
      throw error;
    }
  }

  async list(query: EnrollmentQuery) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        ...(query.studentId ? { studentId: query.studentId } : {}),
        ...(query.programId ? { programId: query.programId } : {}),
        ...(query.periodId ? { periodId: query.periodId } : {}),
        ...(query.groupId ? { groupId: query.groupId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: {
        student: { include: { person: true } },
        program: true,
        group: true,
        period: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return enrollments.map((enrollment) => ({
      id: enrollment.id,
      status: enrollment.status,
      studentId: enrollment.studentId,
      studentName:
        `${enrollment.student.person.firstName} ${enrollment.student.person.lastName}`.trim(),
      documentNumber: enrollment.student.person.documentNumber,
      programName: enrollment.program.name,
      groupCode: enrollment.group.code,
      periodName: enrollment.period.name,
      enrolledAt: enrollment.enrolledAt.toISOString(),
      confirmedAt: enrollment.confirmedAt?.toISOString() ?? null,
      withdrawnAt: enrollment.withdrawnAt?.toISOString() ?? null,
    }));
  }

  async withdraw(
    id: string,
    reason: string,
    actorUserId: string,
    request: FastifyRequest,
  ) {
    const meta = requestMeta(request);
    return this.prisma.$transaction(async (tx) => {
      const enrollment = await tx.enrollment.findUnique({ where: { id } });
      if (!enrollment) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'La matrícula no existe.',
        });
      }

      const groupRows = await tx.$queryRaw<LockedGroupRow[]>`
        SELECT g.id,
               g."programId",
               g."periodId",
               g."maxCapacity",
               g."occupiedCount",
               g.status::text AS status,
               p.name AS "programName",
               g.code AS "groupCode"
        FROM groups g
        JOIN programs p ON p.id = g."programId"
        WHERE g.id = ${enrollment.groupId}::uuid
        FOR UPDATE OF g
      `;
      const group = groupRows[0];
      if (!group) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'El grupo de la matrícula no existe.',
        });
      }

      const decision = evaluateWithdrawal({
        enrollment: toSnapshot(enrollment),
        group: {
          id: group.id,
          programId: group.programId,
          periodId: group.periodId,
          maxCapacity: group.maxCapacity,
          occupiedCount: group.occupiedCount,
          status: group.status as GroupStatus,
        },
      });
      if (!decision.ok) throw decision.error;

      const now = new Date();
      const updated = await tx.enrollment.update({
        where: { id },
        data: {
          status: 'RETIRADO',
          withdrawnAt: now,
          withdrawalReason: reason,
          updatedByUserId: actorUserId,
        },
      });
      await tx.group.update({
        where: { id: group.id },
        data: {
          occupiedCount: decision.value.group.occupiedCount,
          status: decision.value.group.status as PrismaGroupStatus,
        },
      });
      await this.audit.record(
        {
          eventType: 'enrollment.withdrawn',
          actorUserId,
          action: 'WITHDRAW',
          entityType: 'Enrollment',
          entityId: id,
          before: { status: enrollment.status },
          after: { status: updated.status },
          metadata: { reason },
          ...meta,
        },
        tx,
      );

      return { id, status: updated.status, withdrawnAt: now.toISOString() };
    });
  }

  async confirm(id: string, actorUserId: string, request: FastifyRequest) {
    const enrollment = await this.prisma.enrollment.findUnique({ where: { id } });
    if (!enrollment) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'La matrícula no existe.' });
    }
    if (enrollment.status !== 'PREINSCRITO') {
      throw new ConflictException({
        code: 'INVALID_ENROLLMENT_STATUS',
        message: 'Solo una matrícula preinscrita puede confirmarse.',
      });
    }

    const now = new Date();
    const updated = await this.prisma.enrollment.update({
      where: { id },
      data: { status: 'MATRICULADO', confirmedAt: now, updatedByUserId: actorUserId },
    });
    await this.audit.record({
      eventType: 'enrollment.confirmed',
      actorUserId,
      action: 'CONFIRM',
      entityType: 'Enrollment',
      entityId: id,
      before: { status: enrollment.status },
      after: { status: updated.status },
      ...requestMeta(request),
    });

    return { id, status: updated.status, confirmedAt: now.toISOString() };
  }
}
