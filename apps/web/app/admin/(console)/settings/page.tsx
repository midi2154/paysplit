'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { Button, Card, ErrorState, Field, Input, PageSkeleton } from '@/components/ui';
import { AdminPageHeader, AdminPanel } from '@/components/admin-shell';

export default function AdminSettingsPage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!me.data) return;
    setFirstName(me.data.user.firstName);
    setLastName(me.data.user.lastName);
    setPhone(me.data.profile.phone ?? '');
  }, [me.data]);

  if (me.isLoading) return <PageSkeleton />;
  if (me.isError || !me.data) return <ErrorState onRetry={() => me.refetch()} />;

  const user = me.data.user;
  const initials = `${user.firstName.slice(0, 1)}${user.lastName.slice(0, 1)}`.toUpperCase();

  const signOut = async () => {
    await api.auth.logout().catch(() => undefined);
    queryClient.clear();
    router.replace('/admin/login');
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      await api.admin.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Admin profile updated' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not update profile', description: errorMessage(error) });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast({ kind: 'error', title: 'Passwords do not match' });
      return;
    }
    setSavingPassword(true);
    try {
      await api.auth.changePassword({ currentPassword, password: newPassword, confirmPassword });
      toast({
        kind: 'success',
        title: 'Password changed',
        description: 'Sign in again with your new password.',
      });
      window.location.href = '/admin/login';
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not change password',
        description: errorMessage(error),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Settings' }]}
        title="Settings"
        description="Update your administrator profile and password. Changes are audit-logged."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <Card className="overflow-hidden border-brand-150 bg-brand-50/70">
          <div className="p-5">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-xl font-semibold text-brand-700 shadow-card">
              {initials}
            </span>
            <h2 className="mt-4 text-xl font-semibold text-ink-950">
              {user.firstName} {user.lastName}
            </h2>
            <p className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-600">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-500" aria-hidden /> Administrator
            </p>

            <dl className="mt-5 space-y-3 border-t border-brand-150 pt-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-ink-600">Account ID</dt>
                <dd className="break-all text-right font-medium text-ink-950">{user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Created</dt>
                <dd className="font-medium tabular-nums text-ink-950">
                  {new Date(user.createdAt).toLocaleDateString('en-GB')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Role</dt>
                <dd className="font-medium capitalize text-ink-950">{user.role}</dd>
              </div>
            </dl>

            <Button
              variant="secondary"
              className="mt-5 w-full border-brand-300 bg-white text-brand-700 hover:bg-brand-50"
              onClick={signOut}
              icon={<LogOut className="h-4 w-4" aria-hidden />}
            >
              Sign out
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          <AdminPanel title="Personal details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="admin-first-name">
                <Input
                  id="admin-first-name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </Field>
              <Field label="Last name" htmlFor="admin-last-name">
                <Input
                  id="admin-last-name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </Field>
              <Field
                label="Email address"
                htmlFor="admin-email-readonly"
                hint="Admin email is fixed for this assessment build."
              >
                <Input id="admin-email-readonly" value={user.email} disabled />
              </Field>
              <Field label="Phone number" htmlFor="admin-phone">
                <Input
                  id="admin-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                onClick={saveProfile}
                loading={savingProfile}
                icon={<Save className="h-4 w-4" aria-hidden />}
              >
                Save profile
              </Button>
            </div>
          </AdminPanel>

          <AdminPanel
            title="Security"
            description="Password changes sign you out of every session."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Current password" htmlFor="admin-current-password">
                  <Input
                    id="admin-current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                  />
                </Field>
              </div>
              <Field label="New password" htmlFor="admin-new-password">
                <Input
                  id="admin-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </Field>
              <Field label="Confirm new password" htmlFor="admin-confirm-password">
                <Input
                  id="admin-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                variant="secondary"
                onClick={changePassword}
                loading={savingPassword}
                icon={<KeyRound className="h-4 w-4" aria-hidden />}
              >
                Change password
              </Button>
            </div>
          </AdminPanel>

          <Card className="flex items-start gap-3 p-5 text-xs leading-relaxed text-ink-600">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-ink-900">Role and access</p>
              <p className="mt-1">
                Your session has the <strong>admin</strong> role. Admin routes are separate from the
                customer app and every sensitive action is recorded in the audit log. Never share
                admin credentials in the demo video.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
