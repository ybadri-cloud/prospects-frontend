import { FileText, LogOut, Mail, Users, LayoutDashboard } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

function navClass(active: boolean) {
  return cn(
    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
    active
      ? 'bg-primary text-primary-foreground shadow-sm'
      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-2 py-1">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-bold text-white shadow-sm">
          SP
        </div>
        <div>
          <div className="text-sm font-bold leading-tight">{t('app.name')}</div>
          <div className="text-xs text-muted-foreground">{t('app.subtitle')}</div>
        </div>
      </div>

      <nav className="mt-8 flex flex-col gap-1" aria-label={t('shell.main')}>
        <NavLink to="/" end className={({ isActive }) => navClass(isActive)} onClick={onNavigate}>
          <LayoutDashboard className="h-4 w-4" aria-hidden />
          {t('nav.dashboard')}
        </NavLink>
        {user?.role === 'admin' && (
          <>
            <NavLink to="/admin/users" className={({ isActive }) => navClass(isActive)} onClick={onNavigate}>
              <Users className="h-4 w-4" aria-hidden />
              {t('nav.users')}
            </NavLink>
            <NavLink to="/admin/team-leads" className={({ isActive }) => navClass(isActive)} onClick={onNavigate}>
              <Mail className="h-4 w-4" aria-hidden />
              {t('nav.teamLeads')}
            </NavLink>
            <NavLink to="/admin/email-templates" className={({ isActive }) => navClass(isActive)} onClick={onNavigate}>
              <FileText className="h-4 w-4" aria-hidden />
              {t('nav.templates')}
            </NavLink>
          </>
        )}
      </nav>

      <div className="mt-auto space-y-3">
        <div className="rounded-xl border border-border bg-card p-3">
          <button
            type="button"
            className="w-full text-left"
            onClick={() => {
              onNavigate?.();
              navigate('/profile');
            }}
          >
            <div className="truncate text-sm font-semibold">{user?.name}</div>
            <div className="truncate text-xs text-muted-foreground">{user?.email}</div>
          </button>
          <div className="mt-3 flex items-center justify-between">
            <Badge
              className={
                user?.role === 'admin'
                  ? 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-100'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-100'
              }
            >
              {user?.role === 'admin' ? t('role.admin') : t('role.user')}
            </Badge>
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={t('nav.logout')}
              onClick={() => {
                void logout().then(() => navigate('/login'));
              }}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_circle_at_0%_-10%,hsl(250_90%_92%),transparent_40%),radial-gradient(900px_circle_at_100%_0%,hsl(280_90%_94%),transparent_35%)] dark:bg-[radial-gradient(1000px_circle_at_0%_-10%,hsl(250_50%_18%),transparent_40%),radial-gradient(800px_circle_at_100%_0%,hsl(280_40%_16%),transparent_32%)]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
      >
        {t('shell.skip')}
      </a>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 border-r border-border/80 bg-card/80 p-4 backdrop-blur md:block">
          <Sidebar />
        </aside>
        {open && (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/50"
              aria-label={t('shell.closeMenu')}
              onClick={() => setOpen(false)}
            />
            <aside className="relative h-full w-[280px] bg-card p-4 shadow-card">
              <Sidebar onNavigate={() => setOpen(false)} />
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-border/80 bg-card/70 px-4 py-3 backdrop-blur md:hidden">
            <button
              type="button"
              className="rounded-lg border border-border px-3 py-2 text-sm font-semibold"
              onClick={() => setOpen(true)}
              aria-label={t('shell.openMenu')}
            >
              {t('shell.menu')}
            </button>
            <span className="font-bold">{t('app.name')}</span>
          </header>
          <main id="content" className="min-w-0 flex-1 px-4 py-6 md:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
