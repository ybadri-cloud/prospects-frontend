import {
  teamLeadProductTags,
  type PublicTeamLead,
  type SmartTag,
  type TeamLeadTagRef,
} from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { api, ApiError } from '@/lib/api';
import { t } from '@/lib/i18n';
import { tagClass } from '@/lib/tag-color';
import { cn } from '@/lib/utils';

type Editor =
  | { mode: 'create' }
  | { mode: 'edit'; lead: PublicTeamLead }
  | { mode: 'delete'; lead: PublicTeamLead }
  | null;

interface SmartTagsResponse {
  tags: string[];
  smartTags?: SmartTag[];
}

function normalizeSmartTags(data?: SmartTagsResponse): SmartTag[] {
  if (!data) return [];
  if (data.smartTags && data.smartTags.length > 0) return data.smartTags;
  return data.tags.map((name) => ({ id: null, name }));
}

function tagRefKey(tag: TeamLeadTagRef): string {
  return tag.id != null ? `id:${tag.id}` : `name:${tag.name.trim().toLowerCase()}`;
}

function hydrateTagRef(current: TeamLeadTagRef, available: SmartTag[]): TeamLeadTagRef {
  if (current.id != null || !current.name.trim()) return current;
  const target = current.name.trim().toLowerCase();
  const matches = available.filter((item) => item.id != null && item.name.trim().toLowerCase() === target);
  if (matches.length === 1) return { id: matches[0].id, name: matches[0].name };
  return current;
}

export function TeamLeadsPage() {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<Editor>(null);
  const leads = useQuery({
    queryKey: ['team-leads'],
    queryFn: () => api<{ teamLeads: PublicTeamLead[] }>('/api/team-leads'),
  });
  const smartTagsQuery = useQuery({
    queryKey: ['smart-tags'],
    queryFn: () => api<SmartTagsResponse>('/api/meta/smart-tags'),
    staleTime: 60_000,
  });
  const smartTags = useMemo(() => normalizeSmartTags(smartTagsQuery.data), [smartTagsQuery.data]);

  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/team-leads/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast.success(t('toast.leadDeleted'));
      setEditor(null);
      await queryClient.invalidateQueries({ queryKey: ['team-leads'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('common.deleteFailed')),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('leads.title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('leads.subtitle')}</p>
        </div>
        <Button type="button" onClick={() => setEditor({ mode: 'create' })}>
          {t('leads.add')}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('leads.group')}</th>
              <th className="px-4 py-3 font-semibold">{t('leads.leadName')}</th>
              <th className="px-4 py-3 font-semibold">{t('leads.country')}</th>
              <th className="px-4 py-3 font-semibold">{t('leads.product')}</th>
              <th className="px-4 py-3 font-semibold">{t('leads.email')}</th>
              <th className="px-4 py-3 font-semibold">{t('leads.active')}</th>
              <th className="px-4 py-3 text-right font-semibold">{t('col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {leads.data?.teamLeads.map((lead) => {
              const products = teamLeadProductTags(lead);
              return (
                <tr key={lead.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{lead.name}</div>
                    <div className="text-xs text-muted-foreground">{lead.code}</div>
                  </td>
                  <td className="px-4 py-3">{lead.leadName ?? '—'}</td>
                  <td className="px-4 py-3">
                    {lead.country ? (
                      <Badge
                        className={tagClass(lead.country)}
                        title={lead.countryTagId != null ? `#${lead.countryTagId}` : undefined}
                      >
                        {lead.country}
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {products.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {products.map((tag) => (
                          <Badge
                            key={tagRefKey(tag)}
                            className={tagClass(tag.name)}
                            title={tag.id != null ? `#${tag.id}` : undefined}
                          >
                            {tag.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{lead.email}</td>
                  <td className="px-4 py-3">
                    <Badge
                      className={
                        lead.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-100'
                      }
                    >
                      {lead.active ? 'Yes' : 'No'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditor({ mode: 'edit', lead })}>
                        {t('leads.edit')}
                      </Button>
                      <Button type="button" size="sm" variant="destructive" onClick={() => setEditor({ mode: 'delete', lead })}>
                        {t('leads.delete')}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {leads.data && leads.data.teamLeads.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  {t('leads.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {leads.isError && (
        <p className="text-sm text-rose-600">
          {leads.error instanceof ApiError ? leads.error.message : t('common.loadLeads')}
        </p>
      )}

      {editor?.mode === 'create' && (
        <LeadForm
          mode="create"
          tags={smartTags}
          tagsLoading={smartTagsQuery.isPending}
          tagsError={smartTagsQuery.isError}
          onClose={() => setEditor(null)}
        />
      )}
      {editor?.mode === 'edit' && (
        <LeadForm
          mode="edit"
          lead={editor.lead}
          tags={smartTags}
          tagsLoading={smartTagsQuery.isPending}
          tagsError={smartTagsQuery.isError}
          onClose={() => setEditor(null)}
        />
      )}
      {editor?.mode === 'delete' && (
        <Dialog open onOpenChange={(open) => !open && setEditor(null)}>
          <DialogContent title={t('leads.delete')} description={t('leads.deleteBody', { name: editor.lead.name })}>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={remove.isPending}
                onClick={() => remove.mutate(editor.lead.id)}
              >
                {t('leads.delete')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function mergeTagOptions(tags: SmartTag[], selected: TeamLeadTagRef[]): SmartTag[] {
  const byKey = new Map<string, SmartTag>();
  for (const tag of tags) {
    byKey.set(tagRefKey(tag), tag);
  }
  for (const item of selected) {
    const key = tagRefKey(item);
    if (!byKey.has(key) && item.name.trim()) byKey.set(key, item);
  }
  return [...byKey.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || (a.id ?? 0) - (b.id ?? 0),
  );
}

function SmartTagPicker({
  id,
  label,
  mode,
  selected,
  tags,
  loading,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  mode: 'single' | 'multiple';
  selected: TeamLeadTagRef[];
  tags: SmartTag[];
  loading?: boolean;
  placeholder: string;
  onChange: (next: TeamLeadTagRef[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const options = useMemo(() => mergeTagOptions(tags, selected), [tags, selected]);
  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const option of options) {
      const key = option.name.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [options]);
  const selectedKeys = useMemo(() => new Set(selected.map(tagRefKey)), [selected]);
  const needle = query.trim().toLowerCase();
  const shown = needle ? options.filter((tag) => tag.name.toLowerCase().includes(needle)) : options;

  function toggle(option: TeamLeadTagRef) {
    if (mode === 'single') {
      onChange([option]);
      setOpen(false);
      return;
    }
    const key = tagRefKey(option);
    if (selectedKeys.has(key)) {
      onChange(selected.filter((item) => tagRefKey(item) !== key));
    } else {
      onChange([...selected, option]);
    }
  }

  function remove(option: TeamLeadTagRef) {
    const key = tagRefKey(option);
    onChange(selected.filter((item) => tagRefKey(item) !== key));
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <button
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex flex-wrap items-center gap-1">
          {selected.length === 0 && (
            <span className="text-muted-foreground">{loading ? t('common.loading') : placeholder}</span>
          )}
          {selected.map((item) => (
            <span
              key={tagRefKey(item)}
              className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', tagClass(item.name))}
              title={item.id != null ? `#${item.id}` : undefined}
            >
              {item.name}
              {mode === 'multiple' && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`${t('common.cancel')} ${item.name}`}
                  className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  onClick={(event) => {
                    event.stopPropagation();
                    remove(item);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      event.stopPropagation();
                      remove(item);
                    }
                  }}
                >
                  <X className="h-3 w-3" />
                </span>
              )}
            </span>
          ))}
        </div>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="rounded-lg border border-border bg-card p-2 shadow-card">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('leads.tagsSearch')}
              aria-label={t('leads.tagsSearch')}
              className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="mt-2 max-h-48 space-y-1 overflow-auto">
            {options.length === 0 && (
              <p className="px-1 py-1 text-sm text-muted-foreground">
                {loading ? t('common.loading') : t('leads.tagsEmpty')}
              </p>
            )}
            {options.length > 0 && shown.length === 0 && (
              <p className="px-1 py-1 text-sm text-muted-foreground">{t('leads.tagsNoMatch')}</p>
            )}
            {shown.map((option) => {
              const key = tagRefKey(option);
              const checked = selectedKeys.has(key);
              const showId = (duplicateNames.get(option.name.trim().toLowerCase()) ?? 0) > 1 && option.id != null;
              return (
                <label
                  key={key}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-accent',
                    mode === 'single' && checked && 'bg-accent',
                  )}
                >
                  {mode === 'multiple' ? (
                    <input type="checkbox" checked={checked} onChange={() => toggle(option)} />
                  ) : (
                    <input
                      type="radio"
                      name={`${id}-radio`}
                      checked={checked}
                      onChange={() => toggle(option)}
                    />
                  )}
                  <span
                    className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', tagClass(option.name))}
                    title={option.id != null ? `#${option.id}` : undefined}
                  >
                    {option.name}
                  </span>
                  {showId && <span className="text-xs text-muted-foreground">#{option.id}</span>}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function LeadForm({
  mode,
  lead,
  tags,
  tagsLoading,
  tagsError,
  onClose,
}: {
  mode: 'create' | 'edit';
  lead?: PublicTeamLead;
  tags: SmartTag[];
  tagsLoading: boolean;
  tagsError: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(lead?.name ?? '');
  const [leadName, setLeadName] = useState(lead?.leadName ?? '');
  const [email, setEmail] = useState(lead?.email ?? '');
  const [countryTag, setCountryTag] = useState<TeamLeadTagRef | null>(() =>
    lead?.country ? { id: lead.countryTagId, name: lead.country } : null,
  );
  const [productTags, setProductTags] = useState<TeamLeadTagRef[]>(() =>
    lead ? teamLeadProductTags(lead) : [],
  );
  const [active, setActive] = useState(lead?.active ?? true);

  // Hydrate missing Sellsy tag IDs for legacy rows when smart tags load.
  useEffect(() => {
    if (tags.length === 0) return;
    setCountryTag((current) => (current ? hydrateTagRef(current, tags) : current));
    setProductTags((current) => current.map((item) => hydrateTagRef(item, tags)));
  }, [tags]);

  const save = useMutation({
    mutationFn: async () => {
      if (!countryTag || productTags.length === 0) {
        throw new Error(t('leads.tagsRequired'));
      }
      const payload = {
        name,
        leadName,
        email,
        country: countryTag.name,
        countryTagId: countryTag.id,
        productTags,
      };
      if (mode === 'create') {
        await api('/api/team-leads', {
          method: 'POST',
          body: payload,
        });
        return;
      }
      await api(`/api/team-leads/${lead!.id}`, {
        method: 'PATCH',
        body: { ...payload, active },
      });
    },
    onSuccess: async () => {
      toast.success(t('toast.saved'));
      await queryClient.invalidateQueries({ queryKey: ['team-leads'] });
      onClose();
    },
    onError: (error) =>
      toast.error(error instanceof ApiError || error instanceof Error ? error.message : t('common.saveFailed')),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!countryTag || productTags.length === 0) {
      toast.error(t('leads.tagsRequired'));
      return;
    }
    save.mutate();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={mode === 'create' ? t('leads.add') : t('leads.edit')}>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="lead-name">{t('leads.group')}</Label>
            <Input id="lead-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lead-person">{t('leads.leadName')}</Label>
            <Input id="lead-person" value={leadName} onChange={(event) => setLeadName(event.target.value)} />
          </div>
          <SmartTagPicker
            id="lead-country"
            label={t('leads.country')}
            mode="single"
            selected={countryTag ? [countryTag] : []}
            tags={tags}
            loading={tagsLoading}
            placeholder={t('leads.pickTag')}
            onChange={(next) => setCountryTag(next[0] ?? null)}
          />
          <SmartTagPicker
            id="lead-product"
            label={t('leads.product')}
            mode="multiple"
            selected={productTags}
            tags={tags}
            loading={tagsLoading}
            placeholder={t('leads.pickProducts')}
            onChange={setProductTags}
          />
          {tagsError && <p className="text-sm text-rose-600">{t('leads.tagsError')}</p>}
          <div className="space-y-2">
            <Label htmlFor="lead-email">{t('leads.email')}</Label>
            <Input
              id="lead-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          {mode === 'edit' && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={active} onCheckedChange={setActive} aria-label={t('leads.active')} />
              {t('leads.active')}
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {mode === 'create' ? t('leads.create') : t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
