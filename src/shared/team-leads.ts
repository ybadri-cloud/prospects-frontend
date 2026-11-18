import { z } from 'zod';
import { emailSchema, nameSchema } from './users.js';

const leadNameSchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => (value.length === 0 ? null : value));

export const teamLeadTagSchema = z.string().trim().min(1, 'Required.').max(80);

export const createTeamLeadSchema = z.object({
  name: nameSchema,
  leadName: leadNameSchema.optional(),
  email: emailSchema,
  country: teamLeadTagSchema,
  product: teamLeadTagSchema,
});

export const updateTeamLeadSchema = z
  .object({
    name: nameSchema.optional(),
    leadName: leadNameSchema.optional(),
    email: emailSchema.optional(),
    country: teamLeadTagSchema.optional(),
    product: teamLeadTagSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.',
  });

export interface PublicTeamLead {
  id: string;
  code: string;
  name: string;
  leadName: string | null;
  email: string;
  country: string;
  product: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

function tagKey(value: string): string {
  return value.trim().toLowerCase();
}

/** A lead matches when the prospect has both its country tag and its product tag. */
export function matchTeamLead(tags: string[], leads: PublicTeamLead[]): PublicTeamLead | null {
  const have = new Set(tags.map(tagKey).filter(Boolean));
  const matches = leads.filter((lead) => {
    if (!lead.active || !lead.email) return false;
    const country = tagKey(lead.country);
    const product = tagKey(lead.product);
    if (!country || !product) return false;
    return have.has(country) && have.has(product);
  });
  return matches.length === 1 ? matches[0] : null;
}
