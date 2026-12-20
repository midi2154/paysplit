'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  KeyRound,
  Landmark,
  LogOut,
  ScanFace,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { MeResponse } from '@paysplit/shared';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import { cn } from '@/components/ui';
import {
  MobileCanvas,
  MobileCardGroup,
  MobileRow,
  MobileSectionLabel,
} from './mobile-ui';
import { MobileAccountDetails } from './mobile-account-details';
import { MobileNotifications } from './mobile-notifications';
import { MobilePassword } from './mobile-password';
import { MobileDevices } from './mobile-devices';
import { MobileProfileDetails } from './mobile-profile-details';
import { useSignOut } from './use-sign-out';

const VIEWS = [
  'main',
  'profile-details',
  'account-details',
  'notifications',
  'password',
  'devices',
] as const;
type View = (typeof VIEWS)[number];

export function MobileProfile({ data }: { data: MeResponse }) {
  const searchParams = useSearchParams();
  const rawView = searchParams.get('view') ?? 'main';
  const view: View = (VIEWS as readonly string[]).includes(rawView) ? (rawView as View) : 'main';
  const signOut = useSignOut();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  if (view === 'account-details') {
    return <MobileAccountDetails salaryAccount={data.salaryAccount} />;
  }
  if (view === 'notifications') {
    return <MobileNotifications preferences={data.notificationPreferences} />;
  }
  if (view === 'password') {
    return <MobilePassword />;
  }
  if (view === 'devices') {
    return <MobileDevices email={data.user.email} />;
  }
  if (view === 'profile-details') {
    return <MobileProfileDetails data={data} />;
  }

  const initials =
    `${data.user.firstName.slice(0, 1)}${data.user.lastName.slice(0, 1)}`.toUpperCase();
  const accountId = `PS-${data.user.id.slice(0, 8).toUpperCase()}`;

  const copyAccountId = async () => {
    try {
      await navigator.clipboard.writeText(accountId);
      setCopied(true);
      toast({ kind: 'success', title: 'Account ID copied' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ kind: 'error', title: 'Could not copy', description: 'Copy the ID manually.' });
    }
  };

  return (
    <div className="lg:hidden">
      <MobileHeader title="Profile" backHref="/dashboard" />
      <MobileCanvas>
        <div className="mobile-card p-3">
          <Link
            href="/settings?view=profile-details"
            className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-mist-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
          >
            <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-brand-200 text-sm font-semibold text-brand-800">
              {initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink-950">
                {data.user.firstName} {data.user.lastName}
              </span>
              <span className="block truncate text-sm text-ink-600">{data.user.email}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
          </Link>
          <div className="mt-3 flex items-center gap-1.5 px-1">
            <span className="text-sm text-ink-600">Account ID:</span>
            <span className="text-sm font-medium tracking-wide text-ink-950">{accountId}</span>
            <button
              type="button"
              onClick={copyAccountId}
              aria-label="Copy account ID"
              className="grid h-7 w-7 place-items-center rounded-md text-ink-950 transition hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-brand-700" aria-hidden />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <MobileSectionLabel>Main</MobileSectionLabel>
          <MobileCardGroup>
            <MobileRow
              href="/settings?view=account-details"
              icon={<Landmark className="h-6 w-6" />}
              label="Account Details"
            />
            <MobileRow
              href="/settings?view=notifications"
              icon={<Bell className="h-6 w-6" />}
              label="Notification Preference"
            />
          </MobileCardGroup>
        </div>

        <div className="mt-5 space-y-2">
          <MobileSectionLabel>Security</MobileSectionLabel>
          <MobileCardGroup>
            <MobileRow
              href="/settings?view=password"
              icon={<KeyRound className="h-6 w-6" />}
              label="Change Password"
            />
            <MobileRow
              disabled
              icon={<ShieldCheck className="h-6 w-6" />}
              label="2 Factor Authentication"
              description="Not available in this build."
              ariaLabel="2 Factor Authentication — not available in this build"
            />
            <MobileRow
              href="/settings?view=devices"
              icon={<ScanFace className="h-6 w-6" />}
              label="Device Management"
            />
            <div
              className="flex items-center gap-3 px-4 py-4"
              aria-label="Biometrics — not available in this build"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center text-brand-600" aria-hidden>
                <ScanFace className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-ink-950">Biometrics</span>
                <span className="mt-0.5 block text-xs text-ink-600">Not available in this build.</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked="false"
                aria-label="Biometrics — not available in this build"
                disabled
                className="relative inline-flex h-5 w-[38px] shrink-0 cursor-not-allowed items-center rounded-full bg-ink-200"
              >
                <span className="absolute left-[3px] h-3.5 w-3.5 rounded-full bg-white shadow-sm" />
              </button>
            </div>
          </MobileCardGroup>
        </div>

        <div className="mt-5 space-y-2">
          <MobileSectionLabel>Actions</MobileSectionLabel>
          <MobileCardGroup>
            <MobileRow
              onClick={() => void signOut()}
              tone="danger"
              icon={<LogOut className="h-6 w-6" />}
              label="Logout"
              right={<span className="sr-only">Sign out of this device</span>}
            />
            <MobileRow
              disabled
              tone="danger"
              icon={<Trash2 className="h-6 w-6" />}
              label="Delete Account"
              description="Account deletion is not available in this build."
              right={<span className="text-[11px] font-medium text-ink-600">Not available</span>}
              ariaLabel="Delete Account — not available in this build"
            />
          </MobileCardGroup>
        </div>
        <p className={cn('mt-4 px-1 text-[11px] leading-relaxed text-ink-600')}>
          Member since{' '}
          {new Intl.DateTimeFormat('en-GB', {
            month: 'long',
            year: 'numeric',
            timeZone: 'Africa/Lagos',
          }).format(new Date(data.user.createdAt))}
          . KYC status: {data.kyc.status.replaceAll('_', ' ')}.
        </p>
      </MobileCanvas>
    </div>
  );
}
