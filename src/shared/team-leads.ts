import { z } from 'zod';
import type { SmartTag } from './dashboard.js';
import { emailSchema, nameSchema } from './users.js';

const leadNameSchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => (value.length === 0 ? null : value));

export const teamLeadTagSchema = z.string().trim().min(1, 'Required.').max(80);
export const teamLeadTagIdSchema = z.number().int().positive().nullable();

export const teamLeadTagRefSchema = z.object({
  id: teamLeadTagIdSchema.default(null),
  name: teamLeadTagSchema,
});

export type TeamLeadTagRef = z.infer<typeof teamLeadTagRefSchema>;

export const createTeamLeadSchema = z
  .object({
    name: nameSchema,
    leadName: leadNameSchema.optional(),
    email: emailSchema,
    country: teamLeadTagSchema,
    countryTagId: teamLeadTagIdSchema.optional(),
    product: teamLeadTagSchema.optional(),
    productTags: z.array(teamLeadTagRefSchema).min(1).optional(),
  })
  .refine((value) => (value.productTags && value.productTags.length > 0) || Boolean(value.product), {
    message: 'Select at least one product tag.',
    path: ['productTags'],
  });

export const updateTeamLeadSchema = z
  .object({
    name: nameSchema.optional(),
    leadName: leadNameSchema.optional(),
    email: emailSchema.optional(),
    country: teamLeadTagSchema.optional(),
    countryTagId: teamLeadTagIdSchema.optional(),
    product: teamLeadTagSchema.optional(),
    productTags: z.array(teamLeadTagRefSchema).min(1).optional(),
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
  countryTagId: number | null;
  product: string;
  productTags: TeamLeadTagRef[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProspectTagsInput =
  | string[]
  | {
      tags: string[];
      smartTags?: SmartTag[];
    };

function tagKey(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeProspectTags(input: ProspectTagsInput): SmartTag[] {
  if (Array.isArray(input)) {
    return input.map((name) => ({ id: null, name: name.trim() })).filter((tag) => tag.name.length > 0);
  }
  const structured = (input.smartTags ?? [])
    .map((tag) => ({ id: tag.id ?? null, name: tag.name.trim() }))
    .filter((tag) => tag.name.length > 0 || tag.id != null);
  if (structured.length > 0) {
    const seenNames = new Set(structured.map((tag) => tagKey(tag.name)).filter(Boolean));
    for (const raw of input.tags) {
      const name = raw.trim();
      if (name && !seenNames.has(tagKey(name))) {
        structured.push({ id: null, name });
      }
    }
    return structured;
  }
  return input.tags.map((name) => ({ id: null, name: name.trim() })).filter((tag) => tag.name.length > 0);
}

export function teamLeadProductTags(lead: Pick<PublicTeamLead, 'product' | 'productTags'>): TeamLeadTagRef[] {
  if (lead.productTags.length > 0) return lead.productTags;
  const fallback = lead.product.trim();
  return fallback ? [{ id: null, name: fallback }] : [];
}

function hasMatchingTag(prospectTags: SmartTag[], target: TeamLeadTagRef): boolean {
  const targetName = tagKey(target.name);
  if (target.id != null) {
    if (prospectTags.some((tag) => tag.id === target.id)) return true;
    const prospectHasIds = prospectTags.some((tag) => tag.id != null);
    if (prospectHasIds) return false;
  }
  return Boolean(targetName) && prospectTags.some((tag) => tagKey(tag.name) === targetName);
}

/**
 * Returns every active lead matching the prospect (country tag AND at least one product tag).
 * Matches by Sellsy smart-tag ID when available, falling back to tag name for legacy rows.
 */
export function matchTeamLeads(input: ProspectTagsInput, leads: PublicTeamLead[]): PublicTeamLead[] {
  const prospectTags = normalizeProspectTags(input);
  if (prospectTags.length === 0) return [];
  return leads.filter((lead) => {
    if (!lead.active || !lead.email) return false;
    const countryTarget: TeamLeadTagRef = { id: lead.countryTagId ?? null, name: lead.country };
    if (countryTarget.id == null && !tagKey(countryTarget.name)) return false;
    const products = teamLeadProductTags(lead).filter((tag) => tag.id != null || Boolean(tagKey(tag.name)));
    if (products.length === 0) return false;
    return hasMatchingTag(prospectTags, countryTarget) && products.some((tag) => hasMatchingTag(prospectTags, tag));
  });
}

/** Deduplicated recipient emails for all active leads matching a prospect. */
export function matchTeamLeadEmails(input: ProspectTagsInput, leads: PublicTeamLead[]): string[] {
  const emails: string[] = [];
  const seen = new Set<string>();
  for (const lead of matchTeamLeads(input, leads)) {
    const email = lead.email.trim();
    const key = email.toLowerCase();
    if (!email || seen.has(key)) continue;
    seen.add(key);
    emails.push(email);
  }
  return emails;
}

/** A lead matches when the prospect has both its country tag and a product tag (unique match). */
export function matchTeamLead(input: ProspectTagsInput, leads: PublicTeamLead[]): PublicTeamLead | null {
  const matches = matchTeamLeads(input, leads);
  return matches.length === 1 ? matches[0] : null;
}
