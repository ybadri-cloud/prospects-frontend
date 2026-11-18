import { z } from 'zod';
import { emailSchema } from './users.js';

export const emailTemplateCodeSchema = z.enum(['to_process', 'to_follow_up']);
export type EmailTemplateCode = z.infer<typeof emailTemplateCodeSchema>;

export const sendProspectEmailSchema = z.object({
  to: emailSchema,
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().max(200).optional().default(''),
  postalCode: z.string().trim().max(40).optional().default(''),
  sellsyUrl: z.string().trim().max(500).optional().default(''),
  commentTotal: z.number().int().min(0),
});

export const sendProspectEmailBatchSchema = z.object({
  messages: z
    .array(
      sendProspectEmailSchema.extend({
        prospectId: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(50),
});

export const updateEmailTemplateSchema = z
  .object({
    subject: z.string().max(200).optional(),
    body: z.string().max(100_000).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.',
  });

export interface PublicEmailTemplate {
  id: string;
  code: EmailTemplateCode;
  name: string;
  subject: string;
  body: string;
  updatedAt: string;
}

/** No comments → À traiter. One or more comments → À relancer. */
export function templateCodeForComments(commentTotal: number): EmailTemplateCode {
  return commentTotal > 0 ? 'to_follow_up' : 'to_process';
}
