import type { ApiErrorBody } from '@/shared';
import { t } from '@/lib/i18n';

const base = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  redirectOn401?: boolean;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, redirectOn401 = true, headers, ...rest } = options;
  const response = await fetch(`${base}${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return undefined as T;

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = (isJson ? await response.json() : null) as ApiErrorBody | T | null;

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | null;
    const code = errorBody?.error?.code ?? 'REQUEST_FAILED';
    const message = errorBody?.error?.message ?? t('common.requestFailed');
    if (
      response.status === 401 &&
      redirectOn401 &&
      !window.location.pathname.startsWith('/login')
    ) {
      window.location.assign('/login');
    }
    throw new ApiError(response.status, code, message, errorBody?.error?.details);
  }

  return payload as T;
}

export async function downloadCsv(query: string, filename: string): Promise<void> {
  const response = await fetch(`${base}/api/dashboard/export.csv?${query}`, { credentials: 'include' });
  if (!response.ok) {
    let message = t('common.exportFailed');
    try {
      const payload = (await response.json()) as ApiErrorBody;
      message = payload.error?.message ?? message;
    } catch {
      /* response was not JSON */
    }
    if (response.status === 401 && !window.location.pathname.startsWith('/login')) {
      window.location.assign('/login');
    }
    throw new ApiError(response.status, 'EXPORT_FAILED', message);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
