import type { DashboardSummary } from '@/shared';
import { motion } from 'framer-motion';
import { MessageSquare, MessageSquareOff, Percent, Users } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { t } from '@/lib/i18n';

function useCount(value: number, digits = 0) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 650);
      const eased = 1 - (1 - progress) ** 3;
      const next = value * eased;
      setDisplay(digits === 0 ? Math.round(next) : Math.round(next * 10) / 10);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, digits]);
  return display;
}

function Stat({
  label,
  value,
  hint,
  icon,
  tone,
  digits = 0,
  suffix = '',
  index,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: ReactNode;
  tone: string;
  digits?: number;
  suffix?: string;
  index: number;
}) {
  const display = useCount(value, digits);
  const formatted =
    digits === 0
      ? display.toLocaleString('en-GB')
      : display.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.35 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-4 shadow-card"
    >
      <div className={`absolute -right-6 -top-8 h-24 w-24 rounded-full blur-2xl ${tone}`} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-card text-foreground shadow-sm ring-1 ring-border">
          {icon}
        </span>
      </div>
      <p className="relative mt-3 text-3xl font-bold tracking-tight">
        {formatted}
        {suffix}
      </p>
      {hint && <p className="relative mt-1 text-xs text-muted-foreground">{hint}</p>}
    </motion.article>
  );
}

export function SummaryCards({ summary }: { summary: DashboardSummary }) {
  const coverage = summary.prospects === 0 ? 0 : (summary.withComments / summary.prospects) * 100;
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label={t('summary.region')}>
      <Stat
        index={0}
        label={t('summary.prospects')}
        value={summary.prospects}
        icon={<Users className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />}
        tone="bg-indigo-400/40"
      />
      <Stat
        index={1}
        label={t('summary.with')}
        value={summary.withComments}
        icon={<MessageSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />}
        tone="bg-emerald-400/40"
      />
      <Stat
        index={2}
        label={t('summary.without')}
        value={summary.withoutComments}
        icon={<MessageSquareOff className="h-4 w-4 text-amber-600 dark:text-amber-300" />}
        tone="bg-amber-400/50"
      />
      <Stat
        index={3}
        label={t('summary.total')}
        value={summary.totalComments}
        icon={<MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-300" />}
        tone="bg-violet-400/40"
      />
      <Stat
        index={4}
        label={t('summary.coverage')}
        value={coverage}
        digits={1}
        suffix="%"
        hint={t('summary.coverageHint')}
        icon={<Percent className="h-4 w-4 text-rose-600 dark:text-rose-300" />}
        tone="bg-rose-400/40"
      />
    </section>
  );
}
