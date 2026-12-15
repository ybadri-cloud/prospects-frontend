export interface DashboardRange {
  start: string;
  end: string;
  timezone: string;
}

export interface DashboardSummary {
  prospects: number;
  withComments: number;
  withoutComments: number;
  totalComments: number;
}

export interface SmartTag {
  id: number | null;
  name: string;
}

export interface DashboardProspect {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  tags: string[];
  smartTags?: SmartTag[];
  city: string | null;
  postalCode: string | null;
  createdAt: string;
  sellsyUrl: string | null;
  /** Distinct people who wrote a counted comment. Empty when nobody did. */
  agents: string[];
  /** Counts keyed by YYYY-MM-DD. Days with zero comments are omitted. */
  commentDays: Record<string, number>;
  commentTotal: number;
}

export interface DashboardPagination {
  page: number;
  pageSize: number;
  total: number;
}

export interface DashboardResponse {
  range: DashboardRange;
  days: string[];
  summary: DashboardSummary;
  /** Tags present on the unfiltered range, for the tag picker. */
  availableTags: string[];
  /** Agents who commented in the unfiltered range, for the agent picker. */
  availableAgents: string[];
  prospects: DashboardProspect[];
  pagination: DashboardPagination;
  fetchedAt: string;
  cached: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
