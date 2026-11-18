import type { PublicUser, Role } from '@/shared';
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
import { useAuth } from '@/lib/auth';
import { t } from '@/lib/i18n';

type Editor =
  | { mode: 'create' }
  | { mode: 'edit'; user: PublicUser }
  | { mode: 'delete'; user: PublicUser }
  | null;

export function UsersPage() {
  const { user: current } = useAuth();
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<Editor>(null);
  const users = useQuery({
    queryKey: ['users'],
    queryFn: () => api<{ users: PublicUser[] }>('/api/users'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/users/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast.success(t('toast.deleted'));
      setEditor(null);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : t('common.deleteFailed')),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('users.title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('users.subtitle')}</p>
        </div>
        <Button type="button" onClick={() => setEditor({ mode: 'create' })}>
          {t('users.add')}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('field.name')}</th>
              <th className="px-4 py-3 font-semibold">{t('field.email')}</th>
              <th className="px-4 py-3 font-semibold">{t('field.role')}</th>
              <th className="px-4 py-3 font-semibold">{t('users.active')}</th>
              <th className="px-4 py-3 text-right font-semibold">{t('col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.data?.users.map((person) => (
              <tr key={person.id} className="border-t border-border">
                <td className="px-4 py-3 font-semibold">{person.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{person.email}</td>
                <td className="px-4 py-3">
                  <Badge
                    className={
                      person.role === 'admin'
                        ? 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-100'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-100'
                    }
                  >
                    {person.role === 'admin' ? t('role.admin') : t('role.user')}
                  </Badge>
                </td>
                <td className="px-4 py-3">{person.active ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setEditor({ mode: 'edit', user: person })}>
                      {t('users.edit')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={person.id === current?.id}
                      onClick={() => setEditor({ mode: 'delete', user: person })}
                    >
                      {t('users.delete')}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {users.data && users.data.users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  {t('users.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {users.isError && (
        <p className="text-sm text-rose-600">{users.error instanceof ApiError ? users.error.message : t('common.loadUsers')}</p>
      )}

      {editor?.mode === 'create' && <UserForm mode="create" onClose={() => setEditor(null)} />}
      {editor?.mode === 'edit' && (
        <UserForm mode="edit" user={editor.user} self={editor.user.id === current?.id} onClose={() => setEditor(null)} />
      )}
      {editor?.mode === 'delete' && (
        <Dialog open onOpenChange={(open) => !open && setEditor(null)}>
          <DialogContent title={t('users.delete')} description={t('users.deleteBody', { name: editor.user.name })}>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(editor.user.id)}>
                {t('users.delete')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function UserForm({
  mode,
  user,
  self,
  onClose,
}: {
  mode: 'create' | 'edit';
  user?: PublicUser;
  self?: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(user?.role ?? 'user');
  const [active, setActive] = useState(user?.active ?? true);

  const save = useMutation({
    mutationFn: async () => {
      if (mode === 'create') {
        await api('/api/users', { method: 'POST', body: { name, email, password, role } });
        return;
      }
      await api(`/api/users/${user!.id}`, {
        method: 'PATCH',
        body: {
          name,
          ...(self ? {} : { role, active }),
          ...(password ? { password } : {}),
        },
      });
    },
    onSuccess: async () => {
      toast.success(t('toast.saved'));
      await queryClient.invalidateQueries({ queryKey: ['users'] });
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
      <DialogContent title={mode === 'create' ? t('users.add') : t('users.edit')}>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="user-name">{t('field.name')}</Label>
            <Input id="user-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          {mode === 'create' && (
            <div className="space-y-2">
              <Label htmlFor="user-email">{t('field.email')}</Label>
              <Input id="user-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="user-password">{t('field.password')}</Label>
            <Input
              id="user-password"
              type="password"
              required={mode === 'create'}
              minLength={mode === 'create' || password ? 8 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === 'edit' ? t('users.passwordKeep') : undefined}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="user-role">{t('field.role')}</Label>
            <select
              id="user-role"
              disabled={self}
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-60"
            >
              <option value="user">{t('role.user')}</option>
              <option value="admin">{t('role.admin')}</option>
            </select>
          </div>
          {mode === 'edit' && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={active} disabled={self} onCheckedChange={setActive} aria-label={t('users.active')} />
              {t('users.active')}
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {mode === 'create' ? t('users.create') : t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
