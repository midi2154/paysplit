'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Save, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Card,
  ErrorState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  Button,
} from '@/components/ui';

export default function AdminSettingsPage() {
  const me = useMe();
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
      toast({ kind: 'success', title: 'Password changed', description: 'Sign in again with your new password.' });
      window.location.href = '/admin/login';
    } catch (error) {
      toast({ kind: 'error', title: 'Could not change password', description: errorMessage(error) });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Admin settings"
        description="Update your administrator profile and password. Changes are audit-logged."
      />
      <div className="space-y-6">
        <Card className="p-6">
          <SectionHeading title="Profile" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="admin-first-name">
              <Input id="admin-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
            </Field>
            <Field label="Last name" htmlFor="admin-last-name">
              <Input id="admin-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} />
            </Field>
            <Field label="Email" htmlFor="admin-email-readonly" hint="Admin email is fixed for this assessment build.">
              <Input id="admin-email-readonly" value={me.data.user.email} disabled />
            </Field>
            <Field label="Phone number" htmlFor="admin-phone">
              <Input id="admin-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={saveProfile} loading={savingProfile} icon={<Save className="h-4 w-4" />}>
              Save profile
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <SectionHeading title="Password" />
          <div className="mt-4 space-y-3">
            <Field label="Current password" htmlFor="admin-current-password">
              <Input id="admin-current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
            </Field>
            <Field label="New password" htmlFor="admin-new-password">
              <Input id="admin-new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            </Field>
            <Field label="Confirm new password" htmlFor="admin-confirm-password">
              <Input id="admin-confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={changePassword} loading={savingPassword} icon={<KeyRound className="h-4 w-4" />}>
              Change password
            </Button>
          </div>
        </Card>

        <Card className="flex items-start gap-3 p-5 text-xs leading-relaxed text-ink-600">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <p className="text-sm font-semibold text-ink-900">Role and access</p>
            <p className="mt-1">
              Your session has the <strong>admin</strong> role. Admin routes are separate from the
              customer app and every sensitive action is recorded in the audit log. Never share admin
              credentials in the demo video.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
