import { z } from 'zod';

export const ConsentAcceptBodySchema = z.object({
  types: z.array(z.enum(['PRIVACY_NOTICE', 'TERMS_OF_USE'])).min(1).max(2),
});

export const DataRequestCreateBodySchema = z.object({
  type: z.enum(['ACCESS', 'RECTIFICATION', 'SUPPRESSION', 'REVOCATION']),
  description: z.string().min(10).max(2000),
  requesterEmail: z.string().email(),
  requesterDocumentNumber: z.string().min(3).max(30),
});

export type ConsentAcceptBody = z.infer<typeof ConsentAcceptBodySchema>;
export type DataRequestCreateBody = z.infer<typeof DataRequestCreateBodySchema>;
