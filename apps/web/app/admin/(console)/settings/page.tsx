'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { Button, ErrorState, Field, Input, PageSkeleton } from '@/components/ui';
import { AdminPageHeader } from '@/components/admin-shell';
import { AdminAvatar } from '@/components/admin/admin-ui';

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
  const fullName = `${user.firstName} ${user.lastName}`.trim();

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
      <AdminPageHeader breadcrumb={[{ label: 'Setting' }]} title="Setting" />

      <div className="grid gap-4 lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start">
        <section className="rounded-[20px] bg-[linear-gradient(180deg,#EAF6FF_0%,rgba(234,246,255,0)_100%)] p-5">
          <div className="flex items-center gap-4">
            <AdminAvatar name={fullName} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate text-[26px] font-medium leading-8 tracking-[-0.01em] text-ink-950 sm:text-[30px]">
                {fullName}
              </h2>
              <p className="mt-1 text-sm text-ink-600">Administrator</p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 border-t border-brand-500/10 pt-5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-ink-600">Account ID:</dt>
              <dd className="break-all text-right font-medium text-ink-950">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-600">Created:</dt>
              <dd className="font-medium tabular-nums text-ink-950">
                {new Date(user.createdAt).toLocaleDateString('en-CA')}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-600">Role:</dt>
              <dd className="font-medium capitalize text-ink-950">{user.role}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={signOut}
            className="mt-5 inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-brand-500 bg-white text-base font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Sign Out
          </button>
        </section>

        <div className="space-y-5 rounded-[24px] border border-line bg-[#F9F9F9] p-4">
          <section>
            <h2 className="px-2 text-[18px] font-normal leading-[22px] text-ink-950">
              Personal details
            </h2>
            <div className="mt-2 rounded-[20px] border border-line bg-white p-5">
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field label="First name" htmlFor="admin-first-name">
                  <Input
                    id="admin-first-name"
                    className="h-[56px]"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                  />
                </Field>
                <Field label="Last name" htmlFor="admin-last-name">
                  <Input
                    id="admin-last-name"
                    className="h-[56px]"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                  />
                </Field>
                <Field
                  label="Email address"
                  htmlFor="admin-email-readonly"
                  hint="Admin email is fixed for this assessment build."
                >
                  <Input
                    id="admin-email-readonly"
                    className="h-[56px]"
                    value={user.email}
                    disabled
                  />
                </Field>
                <Field label="Phone Number" htmlFor="admin-phone">
                  <Input
                    id="admin-phone"
                    type="tel"
                    autoComplete="tel"
                    className="h-[56px]"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </Field>
              </div>
              <div className="mt-5 flex justify-end">
                <Button
                  onClick={saveProfile}
                  loading={savingProfile}
                  icon={<Save className="h-4 w-4" aria-hidden />}
                >
                  Save profile
                </Button>
              </div>
            </div>
          </section>

          <section>
            <h2 className="px-2 text-[18px] font-normal leading-[22px] text-ink-950">Security</h2>
            <div className="mt-2 rounded-[20px] border border-line bg-white p-5">
              <div>
                <p className="text-sm font-medium text-ink-950">Password</p>
                <p className="mt-0.5 text-xs text-ink-600">
                  Password changes sign you out of every session.
                </p>
              </div>
              <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Current Password" htmlFor="admin-current-password">
                    <Input
                      id="admin-current-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Enter current password"
                      className="h-[56px]"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                    />
                  </Field>
                </div>
                <Field label="New Password" htmlFor="admin-new-password">
                  <Input
                    id="admin-new-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    className="h-[56px]"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </Field>
                <Field label="Confirm New Password" htmlFor="admin-confirm-password">
                  <Input
                    id="admin-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    className="h-[56px]"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </Field>
              </div>
              <div className="mt-5">
                <Button
                  variant="secondary"
                  className="!h-11 !rounded-xl !border-brand-500 !bg-white !px-5 !text-brand-700 hover:!bg-brand-50"
                  onClick={changePassword}
                  loading={savingPassword}
                  icon={<KeyRound className="h-4 w-4" aria-hidden />}
                >
                  Change password
                </Button>
              </div>
            </div>
          </section>

          <div className="flex items-start gap-3 rounded-[20px] border border-line bg-white p-5 text-xs leading-relaxed text-ink-600">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-ink-950">Role and access</p>
              <p className="mt-1">
                Your session has the <strong>admin</strong> role. Admin routes are separate from the
                customer app and every sensitive action is recorded in the audit log. Never share
                admin credentials in the demo video.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
