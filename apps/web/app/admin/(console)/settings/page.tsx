'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { Button, ErrorState, PageSkeleton } from '@/components/ui';
import { AdminPageHeader } from '@/components/admin-shell';
import {
  AdminAvatar,
  AdminField,
  adminInputClass,
} from '@/components/admin/admin-ui';

const PHONE_PREFIXES: Array<{ dial: string; label: string }> = [
  { dial: '+234', label: 'Nigeria' },
  { dial: '+1', label: 'United States' },
  { dial: '+44', label: 'United Kingdom' },
  { dial: '+233', label: 'Ghana' },
  { dial: '+254', label: 'Kenya' },
  { dial: '+27', label: 'South Africa' },
];

/** Split a stored E.164-ish phone into dial prefix + local part. */
function splitPhone(value: string): { dial: string; local: string } {
  const trimmed = value.trim();
  if (!trimmed) return { dial: '+234', local: '' };
  const match = PHONE_PREFIXES.find((prefix) => trimmed.startsWith(prefix.dial));
  if (match) return { dial: match.dial, local: trimmed.slice(match.dial.length).trim() };
  return { dial: '+234', local: trimmed };
}

export default function AdminSettingsPage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dial, setDial] = useState('+234');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!me.data) return;
    setFirstName(me.data.user.firstName);
    setLastName(me.data.user.lastName);
    const parsed = splitPhone(me.data.profile.phone ?? '');
    setDial(parsed.dial);
    setPhoneLocal(parsed.local);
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
      const local = phoneLocal.replace(/[^\d]/g, '');
      await api.admin.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: local ? `${dial}${local}` : undefined,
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

      <div className="px-4 lg:px-5">
        <div className="rounded-[24px] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="grid gap-4 lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start">
            <section className="rounded-[20px] border border-line bg-[linear-gradient(180deg,#EAF6FF_0%,rgba(234,246,255,0)_100%)] px-5 pb-5 pt-5">
              <div className="flex items-center gap-[18px]">
                <AdminAvatar
                  name={fullName}
                  size="lg"
                  className="h-[80px] w-[80px] border-[3px] border-white bg-[#E4E4E4] text-2xl shadow-[0_1px_2px_rgba(16,24,40,0.08)]"
                />
                <div className="min-w-0">
                  <h2 className="truncate text-[28px] font-normal leading-[34px] tracking-[-0.01em] text-black">
                    {fullName}
                  </h2>
                  <p className="mt-1 text-sm leading-5 text-[#6B6B6B]">Administrator</p>
                </div>
              </div>

              <div className="mt-5 border-t border-brand-500/10" />

              <dl className="mt-5 space-y-[15px] text-sm leading-[23px]">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#6B6B6B]">Account ID:</dt>
                  <dd className="min-w-0 break-all text-right font-medium text-ink-950">{user.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#6B6B6B]">Created:</dt>
                  <dd className="font-medium tabular-nums text-ink-950">
                    {new Intl.DateTimeFormat('en-CA', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                    }).format(new Date(user.createdAt))}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={signOut}
                className="mt-[22px] inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-brand-500 bg-white px-4 text-base font-normal text-brand-700 transition hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
              >
                Sign Out
              </button>
            </section>

            <div className="space-y-0 rounded-[20px] border border-line bg-[#F9F9F9] p-2">
              <section>
                <h2 className="px-4 pb-2 pt-2.5 text-[18px] font-normal leading-[22px] text-ink-950">
                  Personal details
                </h2>
                <div className="rounded-[20px] border border-line bg-white p-4">
                  <div className="grid gap-x-5 gap-y-2.5 md:grid-cols-2">
                    <AdminField label="First name" htmlFor="admin-first-name">
                      <input
                        id="admin-first-name"
                        className={adminInputClass}
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(event) => setFirstName(event.target.value)}
                      />
                    </AdminField>
                    <AdminField label="Last name" htmlFor="admin-last-name">
                      <input
                        id="admin-last-name"
                        className={adminInputClass}
                        autoComplete="family-name"
                        value={lastName}
                        onChange={(event) => setLastName(event.target.value)}
                      />
                    </AdminField>
                    <AdminField
                      label="Email address"
                      htmlFor="admin-email-readonly"
                      hint="Admin email is fixed for this assessment build."
                    >
                      <input
                        id="admin-email-readonly"
                        className={adminInputClass}
                        value={user.email}
                        disabled
                      />
                    </AdminField>
                    <AdminField label="Phone Number" htmlFor="admin-phone">
                      <div className="flex h-[60px] w-full overflow-hidden rounded-xl border border-[#D0D5DD] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                        <label htmlFor="admin-phone-dial" className="sr-only">
                          Country calling code
                        </label>
                        <select
                          id="admin-phone-dial"
                          value={dial}
                          onChange={(event) => setDial(event.target.value)}
                          className="h-full shrink-0 appearance-none border-r border-[#D0D5DD] bg-white pl-3.5 pr-7 text-base text-ink-950 focus:outline-none"
                          style={{
                            backgroundImage:
                              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23464646' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'right 8px center',
                          }}
                        >
                          {PHONE_PREFIXES.map((prefix) => (
                            <option key={prefix.dial} value={prefix.dial}>
                              {prefix.dial}
                            </option>
                          ))}
                        </select>
                        <input
                          id="admin-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          aria-label="Phone number"
                          placeholder="801 234 5678"
                          value={phoneLocal}
                          onChange={(event) => setPhoneLocal(event.target.value)}
                          className="h-full min-w-0 flex-1 bg-white px-3.5 text-base text-ink-950 placeholder:text-[#667085] focus:outline-none"
                        />
                      </div>
                    </AdminField>
                  </div>
                  <div className="mt-2 flex justify-end">
                    <Button
                      onClick={saveProfile}
                      loading={savingProfile}
                      className="h-10 rounded-[10px] bg-brand-700 px-4 text-sm font-medium"
                    >
                      Save profile
                    </Button>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="px-4 pb-2 pt-4 text-[18px] font-normal leading-[22px] text-ink-950">
                  Security
                </h2>
                <div className="rounded-[20px] border border-line bg-white p-4">
                  <div>
                    <p className="text-sm font-medium leading-5 text-ink-950">Password</p>
                    <p className="mt-0.5 text-xs leading-[19px] text-ink-600">
                      Password changes sign you out of every session.
                    </p>
                  </div>
                  <div className="mt-3 grid gap-x-5 gap-y-2.5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <AdminField label="Current Password" htmlFor="admin-current-password">
                        <input
                          id="admin-current-password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Enter current password"
                          className={adminInputClass}
                          value={currentPassword}
                          onChange={(event) => setCurrentPassword(event.target.value)}
                        />
                      </AdminField>
                    </div>
                    <AdminField label="New Password" htmlFor="admin-new-password">
                      <input
                        id="admin-new-password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Enter new password"
                        className={adminInputClass}
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                      />
                    </AdminField>
                    <AdminField label="Confirm New Password" htmlFor="admin-confirm-password">
                      <input
                        id="admin-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        className={adminInputClass}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                    </AdminField>
                  </div>
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={changePassword}
                      disabled={savingPassword}
                      className="inline-flex h-10 items-center justify-center rounded-[10px] border border-brand-500 bg-white px-3.5 text-sm font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingPassword ? 'Changing…' : 'Change password'}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
