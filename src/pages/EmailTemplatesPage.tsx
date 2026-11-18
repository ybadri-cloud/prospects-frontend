import type { PublicEmailTemplate } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';
import { t } from '@/lib/i18n';

const SAMPLE_PROSPECT = {
  name: 'Société Exemple',
  email: 'contact@exemple.fr',
  city: 'Lyon',
  postalCode: '69001',
  sellsyUrl: 'https://sellsy.com',
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const PLACEHOLDER = /\{\{\s*\$json\.(name|email|city|postal_code|sellsy_company_url)\s*\}\}/g;

function applySample(value: string, escape: boolean): string {
  const tokens: Record<string, string> = {
    name: SAMPLE_PROSPECT.name,
    email: SAMPLE_PROSPECT.email,
    city: SAMPLE_PROSPECT.city,
    postal_code: SAMPLE_PROSPECT.postalCode,
    sellsy_company_url: SAMPLE_PROSPECT.sellsyUrl,
  };
  return value.replace(PLACEHOLDER, (_match, key: string) => {
    const sample = tokens[key] ?? '';
    return escape ? escapeHtml(sample) : sample;
  });
}

/** Preview only. The stored HTML keeps the {{ $json.* }} placeholders. */
function previewHtml(html: string): string {
  return applySample(html, true);
}

function EmailPreview({ html, title }: { html: string; title: string }) {
  if (!html.trim()) {
    return <p className="text-sm text-muted-foreground">{t('templates.previewEmpty')}</p>;
  }
  return (
    <iframe
      title={title}
      sandbox=""
      srcDoc={previewHtml(html)}
      className="h-[420px] w-full rounded-lg border border-border bg-white"
    />
  );
}

export function EmailTemplatesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<PublicEmailTemplate | null>(null);
  const templates = useQuery({
    queryKey: ['email-templates'],
    queryFn: () => api<{ templates: PublicEmailTemplate[] }>('/api/email-templates'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t('templates.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('templates.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {templates.data?.templates.map((template) => (
          <article key={template.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <h2 className="text-lg font-semibold">{template.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {template.code === 'to_process' ? t('templates.toProcessHint') : t('templates.toFollowUpHint')}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <div>
                <dt className="font-medium">{t('templates.subject')}</dt>
                <dd className="text-muted-foreground">{applySample(template.subject, false) || '—'}</dd>
              </div>
            </dl>
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium">{t('templates.preview')}</p>
              <EmailPreview html={template.body} title={template.name} />
            </div>
            <Button type="button" className="mt-4" variant="outline" onClick={() => setEditing(template)}>
              {t('templates.edit')}
            </Button>
          </article>
        ))}
      </div>
      {templates.isError && (
        <p className="text-sm text-rose-600">
          {templates.error instanceof ApiError ? templates.error.message : t('templates.error')}
        </p>
      )}
      {editing && (
        <TemplateForm
          template={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await queryClient.invalidateQueries({ queryKey: ['email-templates'] });
          }}
        />
      )}
    </div>
  );
}

function TemplateForm({
  template,
  onClose,
  onSaved,
}: {
  template: PublicEmailTemplate;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const save = useMutation({
    mutationFn: () =>
      api(`/api/email-templates/${template.code}`, {
        method: 'PATCH',
        body: { subject, body },
      }),
    onSuccess: async () => {
      toast.success(t('toast.saved'));
      await onSaved();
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
      <DialogContent wide title={template.name} description={t('templates.editHint')}>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="template-subject">{t('templates.subject')}</Label>
            <Input id="template-subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="template-body">{t('templates.body')}</Label>
              <textarea
                id="template-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={18}
                spellCheck={false}
                className="h-[420px] w-full resize-y rounded-lg border border-input bg-card px-3 py-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">{t('templates.preview')}</p>
              <EmailPreview html={body} title={`${template.name} preview`} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
