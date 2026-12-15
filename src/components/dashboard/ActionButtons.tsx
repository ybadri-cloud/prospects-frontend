import {
  copyPayload,
  matchTeamLeadEmails,
  teamLeadProductTags,
  type ActionId,
  type DashboardProspect,
  type PublicTeamLead,
} from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, ExternalLink, Mail } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const iconClass =
  'inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function DisabledIcon({ label, reason, children }: { label: string; reason: string; children: ReactNode }) {
  return (
    <span title={reason}>
      <button type="button" className={cn(iconClass, 'cursor-not-allowed opacity-40')} disabled aria-label={label}>
        {children}
      </button>
    </span>
  );
}

export function ActionButtons({ prospect }: { prospect: DashboardProspect }) {
  const [pickOpen, setPickOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const leads = useQuery({
    queryKey: ['team-leads'],
    queryFn: () => api<{ teamLeads: PublicTeamLead[] }>('/api/team-leads'),
    staleTime: 60_000,
  });
  const activeLeads = (leads.data?.teamLeads ?? []).filter((lead) => lead.active && lead.email);
  const send = useMutation({
    mutationFn: async (recipients: string[]) => {
      if (recipients.length === 1) {
        await api<{ sent: boolean }>('/api/email-templates/send', {
          method: 'POST',
          body: {
            to: recipients[0],
            name: prospect.name,
            email: prospect.email ?? '',
            city: prospect.city ?? '',
            postalCode: prospect.postalCode ?? '',
            sellsyUrl: prospect.sellsyUrl ?? '',
            commentTotal: prospect.commentTotal,
          },
        });
        return { sent: recipients, failed: [] as string[] };
      }

      const sent: string[] = [];
      const failed: string[] = [];
      for (let index = 0; index < recipients.length; index += 50) {
        const chunk = recipients.slice(index, index + 50);
        const response = await api<{ results: Array<{ prospectId: number; ok: boolean; error?: string }> }>(
          '/api/email-templates/send-bulk',
          {
            method: 'POST',
            body: {
              messages: chunk.map((to) => ({
                prospectId: prospect.id,
                to,
                name: prospect.name,
                email: prospect.email ?? '',
                city: prospect.city ?? '',
                postalCode: prospect.postalCode ?? '',
                sellsyUrl: prospect.sellsyUrl ?? '',
                commentTotal: prospect.commentTotal,
              })),
            },
          },
        );
        response.results.forEach((result, i) => {
          const recipient = chunk[i];
          if (!recipient) return;
          if (result.ok) sent.push(recipient);
          else failed.push(`${recipient}: ${result.error ?? t('mail.failed')}`);
        });
      }
      if (sent.length === 0 && failed.length > 0) {
        throw new Error(failed[0]);
      }
      return { sent, failed };
    },
    onSuccess: ({ sent, failed }) => {
      setPickOpen(false);
      if (sent.length > 0) setSentTo(sent.join(', '));
      for (const message of failed) toast.error(message);
    },
    onError: (error) => {
      toast.error(error instanceof ApiError || error instanceof Error ? error.message : t('mail.failed'));
    },
  });

  function openMail(recipients: string[]) {
    send.mutate(recipients);
  }

  function sendEmail() {
    if (activeLeads.length === 0) return;
    const recipients = matchTeamLeadEmails(prospect, activeLeads);
    if (recipients.length > 0) {
      openMail(recipients);
      return;
    }
    setPickOpen(true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyPayload(prospect));
      toast.success(t('toast.copied'));
    } catch {
      toast.error(t('toast.copyFailed'));
    }
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {leads.isPending || activeLeads.length > 0 ? (
        <button
          type="button"
          className={cn(iconClass, 'border-transparent bg-primary text-primary-foreground hover:bg-primary/90')}
          aria-label={t('action.email')}
          title={t('action.email')}
          disabled={send.isPending}
          onClick={sendEmail}
        >
          <Mail className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <DisabledIcon label={t('action.email')} reason={t('action.noTeamLead')}>
          <Mail className="h-4 w-4" aria-hidden />
        </DisabledIcon>
      )}
      <button type="button" className={iconClass} aria-label={t('action.copy')} title={t('action.copy')} onClick={() => void copy()}>
        <Copy className="h-4 w-4" aria-hidden />
      </button>
      {prospect.sellsyUrl ? (
        <a
          href={prospect.sellsyUrl}
          target="_blank"
          rel="noreferrer"
          className={iconClass}
          aria-label={t('action.open')}
          title={t('action.open')}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      ) : (
        <DisabledIcon label={t('action.open')} reason={t('action.noLink')}>
          <ExternalLink className="h-4 w-4" aria-hidden />
        </DisabledIcon>
      )}
      {sentTo && (
        <Dialog open onOpenChange={(open) => !open && setSentTo(null)}>
          <DialogContent title={t('mail.sentTitle')} description={t('mail.sentBody')}>
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden />
              <p className="text-sm text-muted-foreground">{sentTo}</p>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {pickOpen && (
        <Dialog open onOpenChange={setPickOpen}>
          <DialogContent title={t('leads.pickTitle')} description={t('leads.pickBody')}>
            {activeLeads.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('leads.pickEmpty')}</p>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-auto">
                {activeLeads.map((lead) => (
                  <li key={lead.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col rounded-lg border border-border px-3 py-2 text-left hover:bg-accent"
                      onClick={() => {
                        setPickOpen(false);
                        openMail([lead.email]);
                      }}
                    >
                      <span className="text-sm font-semibold">{lead.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {[lead.country, teamLeadProductTags(lead).map((tag) => tag.name).join(', ')]
                          .filter(Boolean)
                          .join(' · ') || lead.email}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function WriteActionDialog({
  prospect,
  action,
  onClose,
}: {
  prospect: DashboardProspect;
  action: ActionId;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labelId, setLabelId] = useState<number | ''>('');
  const [tag, setTag] = useState('');

  const labels = useQuery({
    queryKey: ['task-labels'],
    enabled: action === 'create_task',
    queryFn: () => api<{ labels: Array<{ id: number; name: string }> }>('/api/meta/task-labels'),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (action === 'add_comment') {
        await api(`/api/prospects/${prospect.id}/comments`, { method: 'POST', body: { text } });
      } else if (action === 'create_task') {
        await api(`/api/prospects/${prospect.id}/tasks`, {
          method: 'POST',
          body: { title, dueDate, ...(labelId ? { labelId } : {}) },
        });
      } else if (action === 'add_tag') {
        await api(`/api/prospects/${prospect.id}/tags`, { method: 'POST', body: { tag } });
      } else if (action === 'convert') {
        await api(`/api/prospects/${prospect.id}/convert`, { method: 'POST', body: {} });
      }
    },
    onSuccess: async () => {
      toast.success(t('toast.saved'));
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : t('common.requestFailed'));
    },
  });

  const titles: Partial<Record<ActionId, string>> = {
    add_comment: t('action.comment'),
    create_task: t('action.task'),
    add_tag: t('action.tag'),
    convert: t('action.convert'),
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={titles[action] ?? ''} description={prospect.name}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          {action === 'add_comment' && (
            <div className="space-y-2">
              <Label htmlFor="comment-text">{t('action.commentLabel')}</Label>
              <textarea
                id="comment-text"
                required
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="min-h-28 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          )}
          {action === 'create_task' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="task-title">{t('action.taskTitle')}</Label>
                <Input id="task-title" required value={title} onChange={(event) => setTitle(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-due">{t('action.due')}</Label>
                <Input id="task-due" type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-label">{t('action.label')}</Label>
                <select
                  id="task-label"
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                  value={labelId}
                  onChange={(event) => setLabelId(event.target.value ? Number(event.target.value) : '')}
                >
                  <option value="">—</option>
                  {(labels.data?.labels ?? []).map((label) => (
                    <option key={label.id} value={label.id}>
                      {label.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          {action === 'add_tag' && (
            <div className="space-y-2">
              <Label htmlFor="tag-value">{t('action.tagLabel')}</Label>
              <Input id="tag-value" required value={tag} onChange={(event) => setTag(event.target.value)} />
            </div>
          )}
          {action === 'convert' && <p className="text-sm">{t('action.convertBody', { name: prospect.name })}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {action === 'convert' ? t('action.confirm') : t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
