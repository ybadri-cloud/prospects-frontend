import type { DashboardResponse } from '@/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ProspectMatrix } from '@/components/dashboard/ProspectMatrix';
import { SummaryCards } from '@/components/dashboard/SummaryCards';
import { EmptyState, ErrorState, SummarySkeleton, TableSkeleton } from '@/components/dashboard/States';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { api, ApiError, downloadCsv } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { countDays, formatDisplayDate, presetRange, zonedToday, type Preset } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { tagClass } from '@/lib/tag-color';
import { cn } from '@/lib/utils';

const PRESETS: Preset[] = ['today', 'last7', 'thisMonth', 'lastMonth'];

interface FetchState {
  start: string;
  end: string;
  includeArchived: boolean;
  allComments: boolean;
}

function buildQuery(input: FetchState & {
  q: string;
  tags: string[];
  agents: string[];
  hasComments: 'all' | 'with' | 'without';
  commentDays: string;
  sort: 'name' | 'createdAt' | 'commentCount';
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
  refresh?: boolean;
}) {
  const params = new URLSearchParams();
  params.set('start', input.start);
  params.set('end', input.end);
  params.set('includeArchived', String(input.includeArchived));
  params.set('allComments', String(input.allComments));
  if (input.q.trim()) params.set('q', input.q.trim());
  for (const tag of input.tags) params.append('tags', tag);
  for (const agent of input.agents) params.append('agents', agent);
  params.set('hasComments', input.hasComments);
  if (/^\d+$/.test(input.commentDays)) params.set('commentDays', input.commentDays);
  params.set('sort', input.sort);
  params.set('sortDir', input.sortDir);
  params.set('page', String(input.page));
  params.set('pageSize', String(input.pageSize));
  if (input.refresh) params.set('refresh', 'true');
  return params.toString();
}

export function DashboardPage() {
  const { app } = useAuth();
  const timezone = app?.timezone ?? 'Europe/Paris';
  const maxDays = app?.maxRangeDays ?? 92;
  const initial = useMemo(() => presetRange('thisMonth', timezone), [timezone]);

  const [draft, setDraft] = useState<FetchState>({ ...initial, includeArchived: false, allComments: false });
  const [applied, setApplied] = useState<FetchState>({ ...initial, includeArchived: false, allComments: false });
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [hasComments, setHasComments] = useState<'all' | 'with' | 'without'>('all');
  const [commentDays, setCommentDays] = useState('');
  const [debouncedDays, setDebouncedDays] = useState('');
  const sort = 'createdAt' as const;
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const refreshRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 400);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedDays(commentDays.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [commentDays]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, tags, agents, hasComments, debouncedDays, sort, sortDir, applied]);

  const query = useQuery({
    queryKey: ['dashboard', applied, debouncedQ, tags, agents, hasComments, debouncedDays, sort, sortDir, page, pageSize],
    queryFn: () => {
      const refresh = refreshRef.current;
      refreshRef.current = false;
      const qs = buildQuery({
        ...applied,
        q: debouncedQ,
        tags,
        agents,
        hasComments,
        commentDays: debouncedDays,
        sort,
        sortDir,
        page,
        pageSize,
        refresh,
      });
      return api<DashboardResponse>(`/api/dashboard/prospects?${qs}`);
    },
    placeholderData: keepPreviousData,
  });

  const span = countDays(draft.start, draft.end);
  const rangeError =
    draft.end < draft.start ? t('dashboard.rangeInvalid') : span > maxDays ? t('dashboard.rangeTooLong', { days: maxDays }) : null;
  const dirty =
    draft.start !== applied.start ||
    draft.end !== applied.end ||
    draft.includeArchived !== applied.includeArchived ||
    draft.allComments !== applied.allComments;

  function applyDraft() {
    if (rangeError) {
      toast.error(rangeError);
      return;
    }
    setApplied({ ...draft });
  }

  function applyPreset(preset: Preset) {
    const range = presetRange(preset, timezone);
    const next = { ...draft, ...range };
    setDraft(next);
    setApplied(next);
  }

  async function exportCsv() {
    try {
      const qs = buildQuery({
        ...applied,
        q: debouncedQ,
        tags,
        agents,
        hasComments,
        commentDays: debouncedDays,
        sort,
        sortDir,
        page: 1,
        pageSize,
      });
      await downloadCsv(qs, `prospects-${applied.start}_${applied.end}.csv`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('common.exportFailed'));
    }
  }

  const data = query.data;
  const total = data?.pagination.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const today = zonedToday(timezone);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t('dashboard.title')}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('dashboard.subtitle')}</p>
        </div>
        <p className="text-sm font-medium text-muted-foreground">
          {formatDisplayDate(applied.start)} – {formatDisplayDate(applied.end)}
        </p>
      </header>

      <section className="rounded-xl border border-border bg-card/90 p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-full border border-border bg-background px-3 py-1.5 text-sm font-semibold hover:bg-accent"
            >
              {preset === 'today'
                ? t('preset.today')
                : preset === 'last7'
                  ? t('preset.last7')
                  : preset === 'thisMonth'
                    ? t('preset.thisMonth')
                    : t('preset.lastMonth')}
            </button>
          ))}
          <label className="sr-only" htmlFor="range-start">
            {t('dashboard.start')}
          </label>
          <input
            id="range-start"
            type="date"
            value={draft.start}
            onChange={(event) => setDraft((current) => ({ ...current, start: event.target.value }))}
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
          />
          <label className="sr-only" htmlFor="range-end">
            {t('dashboard.end')}
          </label>
          <input
            id="range-end"
            type="date"
            value={draft.end}
            onChange={(event) => setDraft((current) => ({ ...current, end: event.target.value }))}
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
          />
          <Button type="button" onClick={applyDraft} disabled={!dirty || Boolean(rangeError)}>
            {t('dashboard.apply')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              refreshRef.current = true;
              void query.refetch();
            }}
            disabled={query.isFetching}
          >
            <RefreshCw className={cn('h-4 w-4', query.isFetching && 'animate-spin')} />
            {t('dashboard.refresh')}
          </Button>
          <Button type="button" variant="outline" onClick={() => void exportCsv()} disabled={!data}>
            <Download className="h-4 w-4" />
            {t('dashboard.export')}
          </Button>
        </div>
        {rangeError && <p className="mt-2 text-sm text-rose-600 dark:text-rose-300">{rangeError}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={t('dashboard.search')}
              aria-label={t('dashboard.search')}
              className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <CheckboxFilter
            label={t('dashboard.tags')}
            searchLabel={t('dashboard.tagsSearch')}
            emptyLabel={t('dashboard.tagsEmpty')}
            noMatchLabel={t('dashboard.tagsNoMatch')}
            selected={tags}
            available={data?.availableTags ?? []}
            onChange={setTags}
            renderLabel={(tag) => (
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', tagClass(tag))}>{tag}</span>
            )}
          />
          <CheckboxFilter
            label={t('dashboard.agents')}
            searchLabel={t('dashboard.agentsSearch')}
            emptyLabel={t('dashboard.agentsEmpty')}
            noMatchLabel={t('dashboard.agentsNoMatch')}
            selected={agents}
            available={data?.availableAgents ?? []}
            onChange={setAgents}
          />
          <div className="flex rounded-lg border border-border p-1" role="group" aria-label={t('dashboard.sort')}>
            {(['all', 'with', 'without'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setHasComments(value)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-semibold',
                  hasComments === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                {value === 'all' ? t('filter.all') : value === 'with' ? t('filter.with') : t('filter.without')}
              </button>
            ))}
          </div>
          <label className="flex h-10 items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm">
            <span className="text-muted-foreground">{t('filter.commentDays')}</span>
            <input
              type="number"
              min={0}
              max={366}
              inputMode="numeric"
              value={commentDays}
              placeholder={t('filter.commentDaysPlaceholder')}
              aria-label={t('filter.commentDaysHint')}
              onChange={(event) => setCommentDays(event.target.value)}
              className="w-16 bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </label>
          <select
            aria-label={t('sort.asc')}
            value={sortDir}
            onChange={(event) => setSortDir(event.target.value as typeof sortDir)}
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
          >
            <option value="asc">{t('sort.asc')}</option>
            <option value="desc">{t('sort.desc')}</option>
          </select>
        </div>
      </section>

      {query.isLoading ? <SummarySkeleton /> : data && <SummaryCards summary={data.summary} />}

      {query.isLoading && <TableSkeleton />}
      {query.isError && !data && (
        <ErrorState
          message={query.error instanceof ApiError ? query.error.message : t('common.requestFailed')}
          onRetry={() => {
            refreshRef.current = true;
            void query.refetch();
          }}
        />
      )}
      {query.isError && data && (
        <p className="text-sm text-rose-600 dark:text-rose-300" role="alert">
          {query.error instanceof ApiError ? query.error.message : t('common.requestFailed')}
        </p>
      )}
      {data && data.prospects.length === 0 && <EmptyState />}
      {data && data.prospects.length > 0 && (
        <>
          <ProspectMatrix prospects={data.prospects} days={data.days} today={today} />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">{t('pager.showing', { from, to, total })}</p>
            <div className="flex items-center gap-2">
              <label className="text-muted-foreground" htmlFor="page-size">
                {t('pager.rows')}
              </label>
              <select
                id="page-size"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-input bg-card px-2"
              >
                {[50, 100, 200].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label={t('pager.prev')}>
                {t('pager.prev')}
              </Button>
              <span className="tabular-nums">
                {page} / {pages}
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((current) => current + 1)} aria-label={t('pager.next')}>
                {t('pager.next')}
              </Button>
            </div>
          </div>
        </>
      )}

      {query.isFetching && !query.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          {t('matrix.loading')}
        </p>
      )}

    </div>
  );
}

function CheckboxFilter({
  label,
  searchLabel,
  emptyLabel,
  noMatchLabel,
  selected,
  available,
  onChange,
  renderLabel,
}: {
  label: string;
  searchLabel: string;
  emptyLabel: string;
  noMatchLabel: string;
  selected: string[];
  available: string[];
  onChange: (next: string[]) => void;
  renderLabel?: (item: string) => ReactNode;
}) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = needle ? available.filter((item) => item.toLowerCase().includes(needle)) : available;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          {label}
          {selected.length > 0 ? ` (${selected.length})` : ''}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="h-9 w-full rounded-lg border border-input bg-card pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="mt-2 max-h-64 space-y-1 overflow-auto">
          {available.length === 0 && <p className="text-sm text-muted-foreground">{emptyLabel}</p>}
          {available.length > 0 && shown.length === 0 && (
            <p className="text-sm text-muted-foreground">{noMatchLabel}</p>
          )}
          {shown.map((item) => (
            <label key={item} className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 hover:bg-accent">
              <input
                type="checkbox"
                checked={selected.includes(item)}
                onChange={() =>
                  onChange(selected.includes(item) ? selected.filter((entry) => entry !== item) : [...selected, item])
                }
              />
              {renderLabel ? (
                renderLabel(item)
              ) : (
                <span className="truncate" title={item}>
                  {item}
                </span>
              )}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
