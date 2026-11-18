import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { DashboardPage } from '@/pages/DashboardPage';
import { EmailTemplatesPage } from '@/pages/EmailTemplatesPage';
import { LoginPage } from '@/pages/LoginPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { TeamLeadsPage } from '@/pages/TeamLeadsPage';
import { UsersPage } from '@/pages/UsersPage';

function FullScreenLoader() {
  return (
    <div className="grid min-h-screen place-items-center text-sm text-muted-foreground" role="status">
      {t('common.loading')}
    </div>
  );
}

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin/users" element={<UsersPage />} />
            <Route path="admin/team-leads" element={<TeamLeadsPage />} />
            <Route path="admin/email-templates" element={<EmailTemplatesPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
