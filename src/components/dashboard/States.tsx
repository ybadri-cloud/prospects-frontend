import { AlertTriangle, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';

export function SummarySkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4">
      <Skeleton className="h-8 w-64" />
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-200">
        <Inbox className="h-8 w-8" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold">{t('matrix.emptyTitle')}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{t('matrix.emptyBody')}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-rose-200 bg-rose-50 px-6 py-14 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
      <AlertTriangle className="mb-3 h-8 w-8 text-rose-600 dark:text-rose-300" aria-hidden />
      <h2 className="text-lg font-semibold">{t('matrix.errorTitle')}</h2>
      <p className="mt-1 max-w-lg text-sm text-muted-foreground">{message}</p>
      <Button className="mt-4" onClick={onRetry}>
        {t('matrix.retry')}
      </Button>
    </div>
  );
}
