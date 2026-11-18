import type { PublicTeamLead } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { api, ApiError } from '@/lib/api';
import { t } from '@/lib/i18n';

type Editor =
  | { mode: 'create' }
  | { mode: 'edit'; lead: PublicTeamLead }
  | { mode: 'delete'; lead: PublicTeamLead }
  | null;

export function TeamLeadsPage() {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<Editor>(null);
  const leads = useQuery({
    queryKey: ['team-leads'],
    queryFn: () => api<{ teamLeads: PublicTeamLead[] }>('/api/team-leads'),
  });
  const smartTags = useQuery({
    queryKey: ['smart-tags'],
    queryFn: () => api<{ tags: string[] }>('/api/meta/smart-tags'),
    staleTime: 60_000,
  });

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
            {leads.data?.teamLeads.map((lead) => (
              <tr key={lead.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <div className="font-semibold">{lead.name}</div>
                  <div className="text-xs text-muted-foreground">{lead.code}</div>
                </td>
                <td className="px-4 py-3">{lead.leadName ?? '—'}</td>
                <td className="px-4 py-3">{lead.country || '—'}</td>
                <td className="px-4 py-3">{lead.product || '—'}</td>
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
            ))}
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
          tags={smartTags.data?.tags ?? []}
          tagsLoading={smartTags.isPending}
          tagsError={smartTags.isError}
          onClose={() => setEditor(null)}
        />
      )}
      {editor?.mode === 'edit' && (
        <LeadForm
          mode="edit"
          lead={editor.lead}
          tags={smartTags.data?.tags ?? []}
          tagsLoading={smartTags.isPending}
          tagsError={smartTags.isError}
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

function tagOptions(tags: string[], current: string): string[] {
  const options = new Set(tags);
  if (current.trim()) options.add(current);
  return [...options].sort((a, b) => a.localeCompare(b));
}

function TagSelect({
  id,
  label,
  value,
  tags,
  loading,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  tags: string[];
  loading?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
      >
        <option value="">{loading ? t('common.loading') : t('leads.pickTag')}</option>
        {tagOptions(tags, value).map((tag) => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </select>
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
  tags: string[];
  tagsLoading: boolean;
  tagsError: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(lead?.name ?? '');
  const [leadName, setLeadName] = useState(lead?.leadName ?? '');
  const [email, setEmail] = useState(lead?.email ?? '');
  const [country, setCountry] = useState(lead?.country ?? '');
  const [product, setProduct] = useState(lead?.product ?? '');
  const [active, setActive] = useState(lead?.active ?? true);

  const save = useMutation({
    mutationFn: async () => {
      if (mode === 'create') {
        await api('/api/team-leads', {
          method: 'POST',
          body: { name, leadName, email, country, product },
        });
        return;
      }
      await api(`/api/team-leads/${lead!.id}`, {
        method: 'PATCH',
        body: { name, leadName, email, country, product, active },
      });
    },
    onSuccess: async () => {
      toast.success(t('toast.saved'));
      await queryClient.invalidateQueries({ queryKey: ['team-leads'] });
      onClose();
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('common.saveFailed')),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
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
          <div className="grid gap-4 sm:grid-cols-2">
            <TagSelect
              id="lead-country"
              label={t('leads.country')}
              value={country}
              tags={tags}
              loading={tagsLoading}
              onChange={setCountry}
            />
            <TagSelect
              id="lead-product"
              label={t('leads.product')}
              value={product}
              tags={tags}
              loading={tagsLoading}
              onChange={setProduct}
            />
          </div>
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
