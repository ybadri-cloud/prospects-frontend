/**
 * Call-to-action registry.
 *
 * Phase 1 actions are always available. The email action is intentionally
 * unconfigured: subject and body stay empty until a template is provided.
 *
 * Adding a CTA:
 * 1. Add an id to `ActionId` and a branch in `resolveActions`.
 * 2. Render it in frontend/src/components/dashboard/ActionButtons.tsx.
 * 3. If it writes to Sellsy, add a method on `SellsyClient` and a route
 *    behind ENABLE_WRITE_ACTIONS. Do not call Sellsy from the UI.
 */

export const emailActionConfig = {
  subject: '',
  body: '',
} as const;

export type ActionId =
  | 'email'
  | 'call'
  | 'copy'
  | 'open_sellsy'
  | 'add_comment'
  | 'create_task'
  | 'add_tag'
  | 'convert';

export interface ActionState {
  id: ActionId;
  label: string;
  phase: 1 | 2;
  /** Phase 2 actions are hidden while the feature flag is off. */
  available: boolean;
  enabled: boolean;
  reason?: string;
}

export interface ActionContext {
  email: string | null;
  phone: string | null;
  sellsyUrl: string | null;
  name: string;
  writeEnabled: boolean;
}

export function buildMailto(email: string, template?: { subject?: string; body?: string }): string {
  const params = new URLSearchParams();
  const subject = template?.subject ?? emailActionConfig.subject;
  const body = template?.body ?? emailActionConfig.body;
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString();
  return query ? `mailto:${email}?${query}` : `mailto:${email}`;
}

export function buildTel(phone: string): string {
  return `tel:${phone.replace(/\s+/g, '')}`;
}

export function copyPayload(input: Pick<ActionContext, 'name' | 'email' | 'phone'>): string {
  return [input.name, input.email, input.phone].filter((part): part is string => Boolean(part)).join(' · ');
}

export function resolveActions(ctx: ActionContext): ActionState[] {
  const write = ctx.writeEnabled;
  return [
    {
      id: 'email',
      label: 'Send email',
      phase: 1,
      available: true,
      enabled: Boolean(ctx.email),
      reason: ctx.email ? undefined : 'No email address',
    },
    {
      id: 'call',
      label: 'Call',
      phase: 1,
      available: true,
      enabled: Boolean(ctx.phone),
      reason: ctx.phone ? undefined : 'No phone number',
    },
    {
      id: 'copy',
      label: 'Copy',
      phase: 1,
      available: true,
      enabled: Boolean(ctx.name || ctx.email || ctx.phone),
      reason: ctx.name || ctx.email || ctx.phone ? undefined : 'Nothing to copy',
    },
    {
      id: 'open_sellsy',
      label: 'Open in Sellsy',
      phase: 1,
      available: true,
      enabled: Boolean(ctx.sellsyUrl),
      reason: ctx.sellsyUrl ? undefined : 'Sellsy link is not configured',
    },
    {
      id: 'add_comment',
      label: 'Add comment',
      phase: 2,
      available: write,
      enabled: write,
      reason: write ? undefined : 'Write actions are disabled',
    },
    {
      id: 'create_task',
      label: 'Create task',
      phase: 2,
      available: write,
      enabled: write,
      reason: write ? undefined : 'Write actions are disabled',
    },
    {
      id: 'add_tag',
      label: 'Add tag',
      phase: 2,
      available: write,
      enabled: write,
      reason: write ? undefined : 'Write actions are disabled',
    },
    {
      id: 'convert',
      label: 'Convert to client',
      phase: 2,
      available: write,
      enabled: write,
      reason: write ? undefined : 'Write actions are disabled',
    },
  ];
}
