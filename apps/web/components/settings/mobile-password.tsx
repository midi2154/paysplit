'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import { MobileButton, MobileCanvas, MobileField, MobileInput } from './mobile-ui';

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  show,
  onToggle,
  label,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  show: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <div className="relative">
      <MobileInput
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pr-11"
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={show ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={show}
        className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-ink-700 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        {show ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
      </button>
    </div>
  );
}

export function MobilePassword() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError(null);
    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (newPassword.length < 12) {
      setError('Use at least 12 characters for the new password.');
      return;
    }
    if (!/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('New password needs an uppercase letter, a lowercase letter and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await api.auth.changePassword({ currentPassword, password: newPassword, confirmPassword });
      toast({
        kind: 'success',
        title: 'Password changed',
        description: 'Sign in again with your new password.',
      });
      queryClient.clear();
      router.replace('/login');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lg:hidden">
      <MobileHeader title="Password" backHref="/settings" />
      <MobileCanvas>
        {error ? (
          <div
            className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </div>
        ) : null}
        <div className="space-y-5">
          <MobileField label="Current Password" htmlFor="m-current-password">
            <PasswordInput
              id="m-current-password"
              label="current password"
              value={currentPassword}
              onChange={setCurrentPassword}
              autoComplete="current-password"
              show={showCurrent}
              onToggle={() => setShowCurrent((open) => !open)}
            />
          </MobileField>
          <MobileField
            label="New Password"
            htmlFor="m-new-password"
            hint="At least 12 characters with upper, lower and a number."
          >
            <PasswordInput
              id="m-new-password"
              label="new password"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              show={showNew}
              onToggle={() => setShowNew((open) => !open)}
            />
          </MobileField>
          <MobileField label="Confirm New Password" htmlFor="m-confirm-password">
            <PasswordInput
              id="m-confirm-password"
              label="confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              show={showConfirm}
              onToggle={() => setShowConfirm((open) => !open)}
            />
          </MobileField>
        </div>
        <div className="mt-10">
          <MobileButton onClick={submit} loading={saving}>
            Change Password
          </MobileButton>
        </div>
        <p className="mt-3 text-center text-xs leading-relaxed text-ink-600">
          Changing your password signs out your other sessions.
        </p>
      </MobileCanvas>
    </div>
  );
}
