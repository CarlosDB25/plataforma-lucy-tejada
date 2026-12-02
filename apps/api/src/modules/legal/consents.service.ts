import { Injectable } from '@nestjs/common';
import { ConsentType, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

export const CURRENT_CONSENT_VERSIONS = {
  privacyNotice: '2026-11',
  terms: '2026-11',
} as const;

export interface ConsentEvidence {
  ipAddress?: string | null;
  userAgent?: string | null;
  source?: string;
  [key: string]: unknown;
}

export interface EnrollmentConsentInput {
  studentPersonId: string;
  guardianPersonId?: string | null;
  studentUserId?: string | null;
  guardianUserId?: string | null;
  privacyNoticeVersion: string;
  termsVersion: string;
  guardianAuthorizationAccepted: boolean;
  evidence: ConsentEvidence;
}

export interface EnrollmentConsentResult {
  dataProcessingConsentId: string;
  privacyNoticeConsentId: string;
  termsConsentId: string;
  guardianAuthorizationConsentId: string | null;
}

@Injectable()
export class ConsentsService {
  constructor(private readonly prisma: PrismaService) {}

  async status(
    userId: string,
    personId: string,
  ): Promise<{
    privacyNoticeVersion: string;
    termsVersion: string;
    privacyNoticeAccepted: boolean;
    termsAccepted: boolean;
  }> {
    const consents = await this.prisma.consent.findMany({
      where: {
        OR: [{ personId }, { userId }],
        type: { in: [ConsentType.PRIVACY_NOTICE, ConsentType.TERMS_OF_USE] },
      },
      orderBy: { acceptedAt: 'desc' },
    });

    return {
      privacyNoticeVersion: CURRENT_CONSENT_VERSIONS.privacyNotice,
      termsVersion: CURRENT_CONSENT_VERSIONS.terms,
      privacyNoticeAccepted: consents.some(
        (consent) =>
          consent.type === ConsentType.PRIVACY_NOTICE &&
          consent.version === CURRENT_CONSENT_VERSIONS.privacyNotice,
      ),
      termsAccepted: consents.some(
        (consent) =>
          consent.type === ConsentType.TERMS_OF_USE &&
          consent.version === CURRENT_CONSENT_VERSIONS.terms,
      ),
    };
  }

  async accept(
    userId: string,
    personId: string,
    types: Array<'PRIVACY_NOTICE' | 'TERMS_OF_USE'>,
    evidence: ConsentEvidence,
  ): Promise<void> {
    for (const type of types) {
      await this.prisma.consent.create({
        data: {
          personId,
          userId,
          type,
          version:
            type === 'PRIVACY_NOTICE'
              ? CURRENT_CONSENT_VERSIONS.privacyNotice
              : CURRENT_CONSENT_VERSIONS.terms,
          ipAddress: evidence.ipAddress ?? null,
          userAgent: evidence.userAgent ?? null,
          evidence: evidence as Prisma.InputJsonValue,
        },
      });
    }
  }

  async recordEnrollmentConsents(
    tx: Prisma.TransactionClient,
    input: EnrollmentConsentInput,
  ): Promise<EnrollmentConsentResult> {
    const create = (
      personId: string,
      userId: string | null | undefined,
      type: ConsentType,
      version: string,
    ) =>
      tx.consent.create({
        data: {
          personId,
          userId: userId ?? null,
          type,
          version,
          ipAddress: input.evidence.ipAddress ?? null,
          userAgent: input.evidence.userAgent ?? null,
          evidence: input.evidence as Prisma.InputJsonValue,
        },
      });

    const dataProcessing = await create(
      input.studentPersonId,
      input.studentUserId,
      ConsentType.DATA_PROCESSING,
      input.privacyNoticeVersion,
    );
    const privacyNotice = await create(
      input.studentPersonId,
      input.studentUserId,
      ConsentType.PRIVACY_NOTICE,
      input.privacyNoticeVersion,
    );
    const terms = await create(
      input.studentPersonId,
      input.studentUserId,
      ConsentType.TERMS_OF_USE,
      input.termsVersion,
    );

    let guardianAuthorization: { id: string } | null = null;
    if (input.guardianPersonId && input.guardianAuthorizationAccepted) {
      guardianAuthorization = await create(
        input.guardianPersonId,
        input.guardianUserId,
        ConsentType.GUARDIAN_AUTHORIZATION,
        input.privacyNoticeVersion,
      );
    }

    return {
      dataProcessingConsentId: dataProcessing.id,
      privacyNoticeConsentId: privacyNotice.id,
      termsConsentId: terms.id,
      guardianAuthorizationConsentId: guardianAuthorization?.id ?? null,
    };
  }
}
