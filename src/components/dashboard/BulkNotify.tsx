import { matchTeamLeadEmails, type DashboardProspect, type PublicTeamLead } from '@/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { api, ApiError } from '@/lib/api';
import { t } from '@/lib/i18n';

interface MailResult {
  prospectId: number;
  ok: boolean;
  error?: string;
}

interface Outgoing {
  prospect: DashboardProspect;
  to: string;
}

interface Report {
  sent: number;
  failed: { name: string; error: string }[];
}

export function BulkNotify({
  prospects,
  onDone,
}: {
  prospects: DashboardProspect[];
  onDone: (succeededIds: number[]) => void;
}) {
  const [pendingPick, setPendingPick] = useState<DashboardProspect[] | null>(null);
  const [picks, setPicks] = useState<Record<number, string>>({});
  const [alreadySent, setAlreadySent] = useState(0);
  const [heldFailures, setHeldFailures] = useState<Report['failed']>([]);
  const [report, setReport] = useState<Report | null>(null);
  const leads = useQuery({
    queryKey: ['team-leads'],
    queryFn: () => api<{ teamLeads: PublicTeamLead[] }>('/api/team-leads'),
    staleTime: 60_000,
  });
  const activeLeads = (leads.data?.teamLeads ?? []).filter((lead) => lead.active && lead.email);

  const send = useMutation({
    mutationFn: (items: Outgoing[]) => deliver(items),
  });

  if (prospects.length === 0 && !pendingPick && !report) return null;

  async function sendMatched() {
    const matched: Outgoing[] = [];
    const unmatched: DashboardProspect[] = [];
    for (const prospect of prospects) {
      const recipients = matchTeamLeadEmails(prospect, activeLeads);
      if (recipients.length > 0) {
        for (const to of recipients) matched.push({ prospect, to });
      } else {
        unmatched.push(prospect);
      }
    }

    const outcome =
      matched.length > 0 ? await send.mutateAsync(matched) : { sentCount: 0, sentIds: [], failed: [] };
    if (outcome.sentIds.length > 0) onDone(outcome.sentIds);

    if (unmatched.length > 0) {
      setAlreadySent(outcome.sentCount);
      setHeldFailures(outcome.failed);
      setPicks({});
      setPendingPick(unmatched);
      return;
    }
    setReport({ sent: outcome.sentCount, failed: outcome.failed });
  }

  async function sendPicked() {
    if (!pendingPick) return;
    const items = pendingPick.flatMap((prospect) => {
      const to = picks[prospect.id];
      return to ? [{ prospect, to }] : [];
    });
    const outcome = await send.mutateAsync(items);
    if (outcome.sentIds.length > 0) onDone(outcome.sentIds);
    const sent = alreadySent + outcome.sentCount;
    const failed = [...heldFailures, ...outcome.failed];
    setPendingPick(null);
    setAlreadySent(0);
    setHeldFailures([]);
    setReport({ sent, failed });
  }

  const ready = pendingPick?.every((prospect) => Boolean(picks[prospect.id])) ?? false;

  return (
    <>
      {prospects.length > 0 && (
        <Button
          type="button"
          size="sm"
          disabled={send.isPending || leads.isPending || activeLeads.length === 0 || pendingPick !== null}
          onClick={() => void sendMatched().catch(showError)}
        >
          {send.isPending ? t('bulk.sending') : t('bulk.send', { count: prospects.length })}
        </Button>
      )}
      {pendingPick && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (open) return;
            const sent = alreadySent;
            const failed = heldFailures;
            setPendingPick(null);
            setAlreadySent(0);
            setHeldFailures([]);
            if (sent > 0 || failed.length > 0) setReport({ sent, failed });
          }}
        >
          <DialogContent
            wide
            title={t('bulk.pickTitle')}
            description={[t('bulk.pickBody'), alreadySent > 0 ? t('bulk.pickSent', { count: alreadySent }) : '']
              .filter(Boolean)
              .join(' ')}
          >
            <ul className="max-h-80 space-y-3 overflow-auto">
              {pendingPick.map((prospect) => (
                <li key={prospect.id} className="grid gap-1 sm:grid-cols-[1fr_16rem] sm:items-center">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{prospect.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {prospect.commentTotal > 0 ? t('bulk.followUp') : t('bulk.toProcess')}
                    </span>
                  </span>
                  <select
                    className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
                    value={picks[prospect.id] ?? ''}
                    onChange={(event) => setPicks((current) => ({ ...current, [prospect.id]: event.target.value }))}
                    aria-label={prospect.name}
                  >
                    <option value="">{t('leads.pickTitle')}</option>
                    {activeLeads.map((lead) => (
                      <option key={lead.id} value={lead.email}>
                        {lead.name} · {lead.email}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <Button type="button" disabled={!ready || send.isPending} onClick={() => void sendPicked().catch(showError)}>
                {send.isPending ? t('bulk.sending') : t('bulk.pickSend')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {report && (
        <Dialog open onOpenChange={(open) => !open && setReport(null)}>
          <DialogContent title={t('bulk.sentTitle')} description={t('bulk.sentBody', { count: report.sent })}>
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              {report.sent > 0 && <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden />}
              {report.failed.length > 0 && (
                <div className="w-full text-left">
                  <p className="text-sm text-rose-600">{t('bulk.failed', { count: report.failed.length })}</p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-sm text-muted-foreground">
                    {report.failed.map((item, idx) => (
                      <li key={`${item.name}-${idx}`}>
                        {item.name}: {item.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function showError(error: unknown) {
  toast.error(error instanceof ApiError ? error.message : t('mail.failed'));
}

async function deliver(
  items: Outgoing[],
): Promise<{ sentCount: number; sentIds: number[]; failed: { name: string; error: string }[] }> {
  let sentCount = 0;
  const failed: { name: string; error: string }[] = [];
  const named = items.filter((item) => item.prospect.name.trim().length > 0);
  const outcomes = new Map<number, { ok: number; fail: number }>();

  for (const item of items) {
    if (!item.prospect.name.trim()) {
      failed.push({ name: item.prospect.name || 'Prospect', error: t('bulk.nameRequired') });
    }
  }

  for (let index = 0; index < named.length; index += 50) {
    const chunk = named.slice(index, index + 50);
    try {
      const response = await api<{ results: MailResult[] }>('/api/email-templates/send-bulk', {
        method: 'POST',
        body: {
          messages: chunk.map(({ prospect, to }) => ({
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
      });
      response.results.forEach((result, i) => {
        const item = chunk[i];
        const prospectId = item?.prospect.id ?? result.prospectId;
        const state = outcomes.get(prospectId) ?? { ok: 0, fail: 0 };
        if (result.ok) {
          sentCount += 1;
          state.ok += 1;
        } else {
          state.fail += 1;
          const label = item ? `${item.prospect.name} (${item.to})` : String(prospectId);
          failed.push({ name: label, error: result.error ?? t('mail.failed') });
        }
        outcomes.set(prospectId, state);
      });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t('mail.failed');
      for (const item of chunk) {
        const state = outcomes.get(item.prospect.id) ?? { ok: 0, fail: 0 };
        state.fail += 1;
        outcomes.set(item.prospect.id, state);
        failed.push({ name: `${item.prospect.name} (${item.to})`, error: message });
      }
      break;
    }
  }

  const sentIds: number[] = [];
  for (const [prospectId, state] of outcomes) {
    if (state.ok > 0 && state.fail === 0) sentIds.push(prospectId);
  }
  return { sentCount, sentIds, failed };
}
