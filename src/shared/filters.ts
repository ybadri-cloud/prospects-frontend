import { z } from 'zod';

/**
 * Shared dashboard filter schema.
 *
 * Adding a filter:
 * 1. Add a field here (this is the contract both sides share).
 * 2. If Sellsy v2 can apply it natively, push it down in
 *    `buildCompanySearchFilters` (backend/src/sellsy/v2/filters.ts).
 * 3. Otherwise add a pure handler in backend/src/filters/apply.ts.
 *    Smart tags and owner are not native v2 company-search filters,
 *    so they stay in memory (or move to the v1 adapter later).
 *
 * Native v2 /companies/search filters we can push down later:
 * created, updated_at, name, email, type, is_archived, contacts,
 * siret, id, country_code, postal_code, reference, favourite_filter.
 */
export const dashboardFilterSchema = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD.'),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD.'),
  includeArchived: z.boolean().default(false),
  /** Prospects that have every one of these tags. Empty means no tag filter. */
  tags: z.array(z.string()).default([]),
  /** Prospects commented by any of these agents. Empty means no agent filter. */
  agents: z.array(z.string()).default([]),
  q: z.string().default(''),
  hasComments: z.enum(['all', 'with', 'without']).default('all'),
  /** Exact number of distinct days that have at least one comment. Omitted means no day filter. */
  commentDays: z.number().int().min(0).max(366).optional(),
  /**
   * When true, comments on these prospects count even if the comment
   * was created outside the selected range. Default off.
   */
  allComments: z.boolean().default(false),
  sort: z.enum(['name', 'createdAt', 'commentCount']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('asc'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(200).default(100),
  refresh: z.boolean().default(false),
});

export type DashboardFilter = z.infer<typeof dashboardFilterSchema>;

export const HAS_COMMENTS = ['all', 'with', 'without'] as const;
export const SORT_FIELDS = ['name', 'createdAt', 'commentCount'] as const;
