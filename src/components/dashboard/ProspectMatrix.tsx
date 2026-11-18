import type { DashboardProspect } from '@/shared';
import { useVirtualizer } from '@tanstack/react-virtual';
import { MessageSquare } from 'lucide-react';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ActionButtons } from '@/components/dashboard/ActionButtons';
import { BulkNotify } from '@/components/dashboard/BulkNotify';
import { Badge } from '@/components/ui/badge';
import { formatDisplayDate, formatShort, isWeekend, weekday } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { tagClass } from '@/lib/tag-color';
import { cn } from '@/lib/utils';

const FIXED = [
  { key: 'select', width: 44, labelKey: 'col.select' as const },
  { key: 'name', width: 156, labelKey: 'col.name' as const },
  { key: 'email', width: 168, labelKey: 'col.email' as const },
  { key: 'phone', width: 120, labelKey: 'col.phone' as const },
  { key: 'tags', width: 128, labelKey: 'col.tags' as const },
  { key: 'city', width: 120, labelKey: 'col.city' as const },
  { key: 'postal', width: 104, labelKey: 'col.postal' as const },
  { key: 'agents', width: 148, labelKey: 'col.agents' as const },
  { key: 'created', width: 92, labelKey: 'col.created' as const },
];

const DAY = 46;
const ACTIONS = 168;

const FIXED_WIDTH = FIXED.reduce((sum, column) => sum + column.width, 0);
/** Keep at least three day columns visible between the pinned block and the actions. */
const DAY_STRIP = DAY * 3;

function layout(pinCount: number) {
  let left = 0;
  return FIXED.map((column, index) => {
    const pinned = index < pinCount;
    const value = { ...column, pinned, left: pinned ? left : 0 };
    if (pinned) left += column.width;
    return value;
  });
}

function pinCountFor(width: number) {
  const reserve = ACTIONS + DAY_STRIP;
  let used = 0;
  let count = 0;
  for (const column of FIXED) {
    if (count > 0 && used + column.width + reserve > width) break;
    used += column.width;
    count += 1;
  }
  return Math.max(2, count);
}

function tone(day: string | null, zebra: boolean, today: string) {
  if (day && day === today) {
    return 'bg-indigo-100 group-hover:bg-indigo-200 dark:bg-indigo-950 dark:group-hover:bg-indigo-900';
  }
  if (day && isWeekend(day)) {
    return 'bg-[#f6f1e4] group-hover:bg-[#efe6cf] dark:bg-[#2a2418] dark:group-hover:bg-[#3a3222]';
  }
  return zebra ? 'bg-zebra group-hover:bg-hover' : 'bg-card group-hover:bg-hover';
}

const ProspectRow = memo(function ProspectRow({
  prospect,
  days,
  today,
  zebra,
  columns,
  checked,
  onToggle,
}: {
  prospect: DashboardProspect;
  days: string[];
  today: string;
  zebra: boolean;
  columns: ReturnType<typeof layout>;
  checked: boolean;
  onToggle: (id: number) => void;
}) {
  const active = prospect.commentTotal > 0;
  const lastPinned = columns.filter((column) => column.pinned).at(-1)?.key;
  return (
    <tr className="group">
      {columns.map((column) => (
        <td
          key={column.key}
          className={cn(
            'h-12 border-b border-border px-3 align-middle',
            tone(null, zebra, today),
          )}
          style={cellStyle(
            column,
            20,
            column.key === 'name' ? (active ? '#10b981' : '#f59e0b') : undefined,
            column.key === lastPinned,
          )}
        >
          {column.key === 'select' && (
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={checked}
              aria-label={t('bulk.selectRow', { name: prospect.name })}
              onChange={() => onToggle(prospect.id)}
            />
          )}
          {column.key === 'name' && (
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold" title={prospect.name}>
                {prospect.name}
              </span>
              {prospect.commentTotal > 0 && (
                <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100">
                  {prospect.commentTotal}
                </span>
              )}
            </div>
          )}
          {column.key === 'email' && (
            <span className="block truncate text-muted-foreground" title={prospect.email ?? undefined}>
              {prospect.email ?? '—'}
            </span>
          )}
          {column.key === 'phone' && (
            <span className="block truncate" title={prospect.phone ?? undefined}>
              {prospect.phone ?? '—'}
            </span>
          )}
          {column.key === 'tags' && <TagList tags={prospect.tags} />}
          {column.key === 'city' && (
            <span className="block truncate" title={prospect.city ?? undefined}>
              {prospect.city ?? '—'}
            </span>
          )}
          {column.key === 'postal' && (
            <span className="block truncate" title={prospect.postalCode ?? undefined}>
              {prospect.postalCode ?? '—'}
            </span>
          )}
          {column.key === 'agents' && (
            <span className="block truncate" title={prospect.agents.length > 0 ? prospect.agents.join(', ') : undefined}>
              {prospect.agents.length > 0 ? prospect.agents.join(', ') : '—'}
            </span>
          )}
          {column.key === 'created' && (
            <span className="tabular-nums">{prospect.createdAt ? formatDisplayDate(prospect.createdAt) : '—'}</span>
          )}
        </td>
      ))}
      {days.map((day) => {
        const count = prospect.commentDays[day] ?? 0;
        return (
          <td key={day} className={cn('h-12 border-b border-border text-center align-middle', tone(day, zebra, today))}>
            {count > 0 ? (
              <span
                role="img"
                title={count === 1 ? t('matrix.comment', { count }) : t('matrix.comments', { count })}
                aria-label={t('matrix.commentOn', { count, day: formatShort(day) })}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/40"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
              </span>
            ) : null}
          </td>
        );
      })}
      <td
        className={cn('h-12 border-b border-border px-1 align-middle', tone(null, zebra, today))}
        style={actionStyle(25)}
      >
        <ActionButtons prospect={prospect} />
      </td>
    </tr>
  );
});

function SelectPage({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="h-4 w-4 accent-primary"
      checked={checked}
      aria-label={t('bulk.selectPage')}
      onChange={onChange}
    />
  );
}

function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return <span className="text-muted-foreground">—</span>;
  const shown = tags.slice(0, 2);
  const extra = tags.length - shown.length;
  return (
    <div className="flex items-center gap-1 overflow-hidden" title={tags.join(', ')}>
      {shown.map((tag) => (
        <Badge key={tag} className={cn('max-w-[84px] truncate', tagClass(tag))}>
          {tag}
        </Badge>
      ))}
      {extra > 0 && <span className="text-xs font-semibold text-muted-foreground">+{extra}</span>}
    </div>
  );
}

function cellStyle(
  column: { pinned: boolean; left: number; width: number },
  zIndex: number,
  accent?: string,
  edge?: boolean,
  header = false,
): CSSProperties {
  const shadow = [
    accent ? `inset 4px 0 0 ${accent}` : '',
    column.pinned && edge ? '4px 0 8px -6px rgba(15, 23, 42, 0.35)' : '',
  ]
    .filter(Boolean)
    .join(', ');
  return {
    position: column.pinned || header ? 'sticky' : 'relative',
    left: column.pinned ? column.left : undefined,
    top: header ? 0 : undefined,
    minWidth: column.width,
    width: column.width,
    maxWidth: column.width,
    zIndex: column.pinned ? zIndex : header ? 30 : 1,
    boxShadow: shadow || undefined,
  };
}

function actionStyle(zIndex: number): CSSProperties {
  return {
    position: 'sticky',
    right: 0,
    minWidth: ACTIONS,
    width: ACTIONS,
    zIndex,
    boxShadow: '-4px 0 8px -6px rgba(15, 23, 42, 0.35)',
  };
}

export function ProspectMatrix({
  prospects,
  days,
  today,
}: {
  prospects: DashboardProspect[];
  days: string[];
  today: string;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [pinCount, setPinCount] = useState(FIXED.length);
  useLayoutEffect(() => {
    const node = parentRef.current;
    if (!node) return;
    const apply = () => setPinCount(pinCountFor(node.clientWidth));
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const columns = layout(pinCount);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const toggle = useCallback((id: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const pageIds = prospects.map((prospect) => prospect.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someChecked = pageIds.some((id) => selected.has(id));
  const togglePage = useCallback(() => {
    setSelected((current) => {
      const next = new Set(current);
      const ids = prospects.map((prospect) => prospect.id);
      if (ids.every((id) => next.has(id))) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  }, [prospects]);
  useEffect(() => {
    const visible = new Set(prospects.map((prospect) => prospect.id));
    setSelected((current) => {
      const next = new Set([...current].filter((id) => visible.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [prospects]);
  const selectedProspects = prospects.filter((prospect) => selected.has(prospect.id));
  const virtualizer = useVirtualizer({
    count: prospects.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 48,
    overscan: 10,
  });
  const items = virtualizer.getVirtualItems();
  const paddingTop = items[0]?.start ?? 0;
  const paddingBottom = virtualizer.getTotalSize() - (items[items.length - 1]?.end ?? 0);
  const tableWidth = FIXED_WIDTH + days.length * DAY + ACTIONS;
  const colSpan = columns.length + days.length + 1;
  const lastPinned = columns.filter((column) => column.pinned).at(-1)?.key;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="text-sm text-muted-foreground">{t('matrix.legend')}</p>
        <BulkNotify
          prospects={selectedProspects}
          onDone={(succeededIds) => {
            const done = new Set(succeededIds);
            setSelected((current) => {
              const next = new Set([...current].filter((id) => !done.has(id)));
              return next;
            });
          }}
        />
      </div>
      <div ref={parentRef} className="max-h-[min(70vh,760px)] overflow-auto" role="region" aria-label={t('matrix.region')}>
        <table className="border-separate border-spacing-0 text-sm" style={{ width: tableWidth, minWidth: '100%' }}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className="border-b border-border bg-card px-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  style={cellStyle(column, 40, undefined, column.key === lastPinned, true)}
                >
                  <span className="flex h-12 items-center">
                    {column.key === 'select' ? (
                      <SelectPage checked={allChecked} indeterminate={someChecked && !allChecked} onChange={togglePage} />
                    ) : (
                      t(column.labelKey)
                    )}
                  </span>
                </th>
              ))}
              {days.map((day) => (
                <th
                  key={day}
                  scope="col"
                  className={cn(
                    'sticky top-0 z-30 h-12 border-b border-border text-center text-[11px] font-semibold leading-tight',
                    day === today
                      ? 'bg-indigo-600 text-white'
                      : isWeekend(day)
                        ? 'bg-[#f3ecda] text-amber-950 dark:bg-[#2a2418] dark:text-amber-100'
                        : 'bg-card text-muted-foreground',
                  )}
                  style={{ minWidth: DAY, width: DAY }}
                >
                  <span className="block">{weekday(day)}</span>
                  <span className="block tabular-nums">{formatShort(day)}</span>
                </th>
              ))}
              <th
                scope="col"
                className="sticky top-0 border-b border-border bg-card px-2 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                style={{ ...actionStyle(50), top: 0 }}
              >
                <span className="flex h-12 items-center justify-end">{t('col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paddingTop > 0 && (
              <tr aria-hidden>
                <td colSpan={colSpan} style={{ height: paddingTop, padding: 0, border: 0 }} />
              </tr>
            )}
            {items.map((item) => {
              const prospect = prospects[item.index];
              return (
                <ProspectRow
                  key={prospect.id}
                  prospect={prospect}
                  days={days}
                  today={today}
                  zebra={item.index % 2 === 1}
                  columns={columns}
                  checked={selected.has(prospect.id)}
                  onToggle={toggle}
                />
              );
            })}
            {paddingBottom > 0 && (
              <tr aria-hidden>
                <td colSpan={colSpan} style={{ height: paddingBottom, padding: 0, border: 0 }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
