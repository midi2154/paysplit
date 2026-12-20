'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  PiggyBank,
  Plane,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatMinor,
  normalisePhone,
  phoneSchema,
  type MeResponse,
  type Wallet,
} from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useToast } from '@/components/toast';
import { Button, ButtonLink, Card, InfoRow, Input, Select, StatusBadge, cn } from '@/components/ui';
import { COUNTRIES, PAY_DAYS, dialFor, ordinal } from './mobile-ui';

/* Figma "Profile & Setting" (web) tokens */
const LABEL = 'text-[14px] font-medium leading-5 text-[#344054]';
const INPUT =
  'h-[60px] rounded-xl border border-[#d0d5dd] bg-white px-3.5 text-[16px] text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.05)] placeholder:text-[#667085] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20';
const SECTION_TITLE = 'px-4 text-[18px] font-normal leading-[22px] text-ink-950';

function DesktopField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={cn('mb-1.5 block', LABEL)}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 py-1.5"
    >
      <span className="min-w-0">
        <span className="block text-[16px] font-normal leading-[145%] text-ink-950">{label}</span>
        <span id={`${id}-description`} className="mt-0.5 block text-xs leading-relaxed text-ink-600">
          {description}
        </span>
      </span>
      <span className="relative inline-flex h-[22px] w-[41px] shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={`${id}-description`}
        />
        <span
          className="absolute inset-0 rounded-full bg-ink-200 transition peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-700 peer-focus-visible:ring-offset-2"
          aria-hidden
        />
        <span
          className="absolute left-[1px] h-[20px] w-[20px] rounded-full bg-[#f8f8f8] shadow-sm transition peer-checked:translate-x-[19px]"
          aria-hidden
        />
      </span>
    </label>
  );
}

function walletVisual(category: string): { icon: ReactNode; tile: string; card: string } {
  switch (category) {
    case 'savings':
      return {
        icon: <PiggyBank className="h-5 w-5" />,
        tile: 'bg-[#0f9523] text-white',
        card: 'from-[#eaffed]',
      };
    case 'emergency':
      return {
        icon: <Activity className="h-5 w-5" />,
        tile: 'bg-[#fc4f24] text-white',
        card: 'from-[#ffedE8]',
      };
    case 'rent':
      return {
        icon: <Home className="h-5 w-5" />,
        tile: 'bg-[#e8a33d] text-white',
        card: 'from-[#fff4e3]',
      };
    case 'bills':
      return {
        icon: <FileText className="h-5 w-5" />,
        tile: 'bg-[#2986c4] text-white',
        card: 'from-[#e6f4fd]',
      };
    case 'education':
      return {
        icon: <GraduationCap className="h-5 w-5" />,
        tile: 'bg-[#5b5bd6] text-white',
        card: 'from-[#eeeefc]',
      };
    case 'travel':
      return {
        icon: <Plane className="h-5 w-5" />,
        tile: 'bg-[#0f9523] text-white',
        card: 'from-[#eaffed]',
      };
    case 'investment':
      return {
        icon: <Briefcase className="h-5 w-5" />,
        tile: 'bg-[#8a38f5] text-white',
        card: 'from-[#f0e5ff]',
      };
    default:
      return {
        icon: <Tag className="h-5 w-5" />,
        tile: 'bg-ink-600 text-white',
        card: 'from-ink-100',
      };
  }
}

export function DesktopSettings({
  data,
  wallets,
}: {
  data: MeResponse;
  wallets: Wallet[] | undefined;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  const [country, setCountry] = useState(data.profile.country ?? 'NG');
  const [phone, setPhone] = useState(data.profile.phone ?? '');
  const [expectedDay, setExpectedDay] = useState(
    data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
  );
  const [notifyTransactions, setNotifyTransactions] = useState(
    data.notificationPreferences.notifyTransactions,
  );
  const [notifySummaries, setNotifySummaries] = useState(
    data.notificationPreferences.notifySummaries,
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [statementFrom, setStatementFrom] = useState('');
  const [statementTo, setStatementTo] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    setCountry(data.profile.country ?? 'NG');
    setPhone(data.profile.phone ?? '');
    setExpectedDay(
      data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
    );
    setNotifyTransactions(data.notificationPreferences.notifyTransactions);
    setNotifySummaries(data.notificationPreferences.notifySummaries);
  }, [
    data.profile.country,
    data.profile.phone,
    data.profile.expectedSalaryDay,
    data.notificationPreferences.notifyTransactions,
    data.notificationPreferences.notifySummaries,
  ]);

  useEffect(() => {
    const today = new Date();
    setStatementFrom(
      `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`,
    );
    setStatementTo(today.toISOString().slice(0, 10));
  }, []);

  const salaryAccount = data.salaryAccount;
  const salaryActive = salaryAccount?.status === 'active';
  const memberSince = new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  }).format(new Date(data.user.createdAt));
  const accountId = `USER${data.user.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 7).toUpperCase()}`;
  const initials =
    `${data.user.firstName.slice(0, 1)}${data.user.lastName.slice(0, 1)}`.toUpperCase();
  const copyableAccount =
    salaryActive && salaryAccount?.accountNumber
      ? `${salaryAccount.accountNumber}\n${salaryAccount.bankName ?? ''}\n${salaryAccount.accountName ?? ''}`
      : null;
  const tierLabel = data.limits.tier === 'verified' ? 'Tier 2' : 'Tier 1';

  const saveProfile = async () => {
    const parsed = phoneSchema(country).safeParse(phone);
    if (!parsed.success) {
      toast({ kind: 'error', title: 'Check your phone number' });
      return;
    }
    setSavingProfile(true);
    try {
      await api.profile.update({
        country,
        phone: normalisePhone(country, phone),
        timezone: data.profile.timezone ?? 'Africa/Lagos',
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Profile saved' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not save profile', description: errorMessage(error) });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveDay = async () => {
    const day = expectedDay ? Number(expectedDay) : null;
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) {
      toast({ kind: 'error', title: 'Expected salary day must be 1–31' });
      return;
    }
    setSavingDay(true);
    try {
      await api.profile.expectedSalaryDay(day);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Expected salary day saved' });
    } catch (error) {
      toast({ kind: 'error', title: 'Could not save', description: errorMessage(error) });
    } finally {
      setSavingDay(false);
    }
  };

  const saveNotifications = async () => {
    setSavingNotifications(true);
    try {
      await api.profile.notifications({ notifyTransactions, notifySummaries });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Notification preferences saved' });
    } catch (error) {
      toast({
        kind: 'error',
        title: 'Could not save preferences',
        description: errorMessage(error),
      });
    } finally {
      setSavingNotifications(false);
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
      queryClient.clear();
      router.replace('/login');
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

  const exportData = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await api.profile.exportData();
      saveBlob(blob, filename);
      toast({ kind: 'success', title: 'Data export downloaded' });
    } catch (error) {
      toast({ kind: 'error', title: 'Export failed', description: errorMessage(error) });
    } finally {
      setExporting(false);
    }
  };

  const downloadStatement = async (format: 'csv' | 'pdf') => {
    if (!statementFrom || !statementTo) {
      toast({ kind: 'error', title: 'Choose a statement period' });
      return;
    }
    setDownloading(format);
    try {
      const { blob, filename } = await api.statements.download(statementFrom, statementTo, format);
      saveBlob(blob, filename);
      toast({ kind: 'success', title: 'Statement downloaded' });
    } catch (error) {
      toast({ kind: 'error', title: 'Download failed', description: errorMessage(error) });
    } finally {
      setDownloading(null);
    }
  };

  const copyAccountId = async () => {
    try {
      await navigator.clipboard.writeText(accountId);
      setCopiedId(true);
      toast({ kind: 'success', title: 'Account ID copied' });
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast({ kind: 'error', title: 'Could not copy', description: 'Copy the ID manually.' });
    }
  };

  return (
    <div className="hidden lg:block">
      <div className="mb-5">
        <h1 className="font-display text-[24px] font-normal leading-8 text-ink-950">
          Profile &amp; Setting
        </h1>
        <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-sm">
          <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
            Dashboard
          </Link>
          <span className="text-ink-400" aria-hidden>
            /
          </span>
          <span className="text-ink-600" aria-current="page">
            Profile &amp; Setting
          </span>
        </nav>
      </div>

      {/* Figma: 1400px white surface card (r32, p16, gap 16) holding two columns */}
      <div className="rounded-[32px] border border-line bg-white p-4">
        <div className="flex items-start gap-4">
          {/* ------------------------------------------------ Left column (420px) */}
          <div className="w-[420px] shrink-0 space-y-2.5">
            {/* Account identity */}
            <section className="rounded-[20px] bg-gradient-to-b from-[#eaf6ff] to-[#eaf6ff]/0 p-5">
              <div className="flex items-center gap-[18px]">
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-[#e4e4e4] text-2xl font-semibold text-brand-800 ring-4 ring-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-[28px] font-normal leading-[145%] text-black">
                    {data.user.firstName} {data.user.lastName}
                  </p>
                  <p className="text-[14px] leading-[145%] text-[#888888]">{tierLabel}</p>
                </div>
              </div>
              <div className="my-5 h-px bg-brand-500/10" />
              <dl className="space-y-3">
                <div className="flex h-6 items-center justify-between gap-3">
                  <dt className="text-[14px] leading-[145%] text-[#888888]">Account ID:</dt>
                  <dd className="flex items-center gap-[7px] text-[16px] leading-[145%] text-black">
                    <span className="tabular-nums">{accountId}</span>
                    <button
                      type="button"
                      onClick={copyAccountId}
                      aria-label="Copy account ID"
                      className="grid h-6 w-6 place-items-center rounded-md text-black transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                    >
                      {copiedId ? (
                        <Check className="h-4 w-4 text-brand-700" aria-hidden />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[14px] leading-[145%] text-[#888888]">Member since:</dt>
                  <dd className="text-[16px] leading-[145%] text-black">{memberSince}</dd>
                </div>
              </dl>
              <button
                type="button"
                disabled
                aria-describedby="photo-unavailable"
                className="mt-5 h-[60px] w-full cursor-not-allowed rounded-xl border-[1.5px] border-[#33a7f5] bg-white/60 px-4 text-[16px] font-medium text-brand-700"
              >
                Change profile photo
              </button>
              <p id="photo-unavailable" className="mt-1.5 text-center text-[11px] text-ink-600">
                Profile photo upload is not available in this build.
              </p>
              <div className="mt-2 flex gap-2">
                <ButtonLink
                  href="/onboarding/kyc"
                  variant="secondary"
                  className="h-[44px] flex-1 rounded-xl text-sm"
                >
                  {data.kyc.status === 'approved' ? 'View verification' : 'Complete verification'}
                </ButtonLink>
                <ButtonLink
                  href="/onboarding/salary-account"
                  variant="secondary"
                  className="h-[44px] flex-1 rounded-xl text-sm"
                >
                  Salary account
                </ButtonLink>
              </div>
            </section>

            {/* My card: light surface holding Account Details, Wallets, Here to help */}
            <section className="rounded-[24px] border border-line bg-[#f9f9f9] p-2">
              <div className="px-5 pb-1 pt-3">
                <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">Account Details</h2>
              </div>
              <div className="mt-1 rounded-[20px] border border-line bg-white p-3.5">
                {salaryAccount ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] leading-[145%] text-[#888888]">Account Number:</p>
                        <p className="break-all font-display text-[40px] font-medium leading-[145%] tracking-tight tabular-nums text-black">
                          {salaryActive
                            ? (salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked)
                            : (salaryAccount.accountNumberMasked ?? '••••••••••')}
                        </p>
                      </div>
                      {copyableAccount ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(copyableAccount);
                              toast({ kind: 'success', title: 'Copied to clipboard' });
                            } catch {
                              toast({ kind: 'error', title: 'Could not copy' });
                            }
                          }}
                          aria-label="Copy account details"
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-black transition hover:bg-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <Copy className="h-5 w-5" aria-hidden />
                        </button>
                      ) : null}
                    </div>
                    <dl className="mt-3 space-y-3">
                      <div>
                        <dt className="text-[14px] leading-[145%] text-[#888888]">Account Name:</dt>
                        <dd className="text-[16px] font-medium leading-[145%] text-black">
                          {salaryAccount.accountName ?? 'PaySplit collection account'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[14px] leading-[145%] text-[#888888]">Bank Name:</dt>
                        <dd className="text-[16px] font-medium leading-[145%] text-black">
                          {salaryAccount.bankName ?? 'Bank pending'}
                        </dd>
                      </div>
                    </dl>
                    {!salaryActive ? (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <StatusBadge status={salaryAccount.status} />
                        <Link
                          href="/onboarding/salary-account"
                          className="text-xs font-semibold text-brand-700 hover:underline"
                        >
                          Manage
                        </Link>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="text-sm text-ink-600">
                    No salary account yet. Complete KYC and provisioning first.{' '}
                    <Link href="/onboarding/kyc" className="font-semibold text-brand-700 hover:underline">
                      Go to verification
                    </Link>
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between px-5 pb-1">
                <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">Wallets</h2>
                <Link href="/wallets" className="text-xs font-semibold text-brand-700 hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-1 space-y-[-44px]">
                {wallets === undefined ? (
                  <div className="space-y-2 px-1 pb-10" aria-busy="true" aria-label="Loading wallets">
                    <div className="skeleton h-[71px] rounded-[22px]" />
                    <div className="skeleton h-[71px] rounded-[22px]" />
                  </div>
                ) : wallets.length > 0 ? (
                  wallets.slice(0, 3).map((wallet) => {
                    const visual = walletVisual(wallet.category);
                    return (
                      <Link
                        key={wallet.id}
                        href={`/wallets/${wallet.id}`}
                        className={cn(
                          'relative flex h-[115px] items-center justify-between gap-4 rounded-[22px] bg-gradient-to-b to-transparent px-4 pb-[60px] pt-4 shadow-[0_18px_36px_rgba(0,0,0,0.05)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                          visual.card,
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-[9px]">
                          <span
                            className={cn(
                              'grid h-[39px] w-[39px] shrink-0 place-items-center rounded-[6px]',
                              visual.tile,
                            )}
                            aria-hidden
                          >
                            {visual.icon}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-medium leading-[17px] text-black">
                              {wallet.name}
                            </span>
                            <span className="mt-1 block truncate text-[12px] leading-[15px] text-[#555653]">
                              {CATEGORY_LABELS[wallet.category] ?? wallet.category}
                            </span>
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-[18px] leading-[22px] tabular-nums text-black">
                            {formatMinor(wallet.balance)}
                          </span>
                          <ChevronRight className="h-5 w-5 text-black" aria-hidden />
                        </span>
                      </Link>
                    );
                  })
                ) : (
                  <div className="mx-1 mb-10 rounded-xl border border-dashed border-line bg-white p-4 text-sm text-ink-600">
                    No wallets yet.{' '}
                    <Link href="/wallets/new" className="font-semibold text-brand-700 hover:underline">
                      Create a wallet
                    </Link>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between px-5 pb-1 pt-3">
                <h2 className="text-[18px] font-normal leading-[22px] text-ink-950">Here to help</h2>
              </div>
              <div className="mt-1 rounded-[20px] border border-line bg-white p-3.5">
                <p className="text-[14px] leading-[145%] text-[#888888]">
                  Questions about your account? Our support team is available around the clock.
                </p>
                <Link
                  href="/transactions"
                  className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium leading-[145%] text-brand-700 hover:underline"
                >
                  Contact support <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </section>

            {/* Real account facts kept from the API */}
            <Card className="rounded-2xl p-4">
              <h2 className="text-[16px] font-medium text-ink-950">Account &amp; limits</h2>
              <p className="mt-0.5 text-xs text-ink-600">
                Verified-tier controls applied before every split runs.
              </p>
              <dl className="mt-2">
                <InfoRow label="Email" value={data.user.email} />
                <InfoRow label="Email verified" value={data.user.emailVerified ? 'Yes' : 'No'} />
                <InfoRow label="KYC status" value={<StatusBadge status={data.kyc.status} />} />
                <InfoRow label="Tier" value={<span className="capitalize">{data.limits.tier}</span>} />
                <InfoRow
                  label="Per beneficiary transfer"
                  value={
                    <span className="tabular-nums">{formatMinor(data.limits.maxPerTransfer)}</span>
                  }
                />
                <InfoRow
                  label="Per pay cycle"
                  value={<span className="tabular-nums">{formatMinor(data.limits.maxPerCycle)}</span>}
                />
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink-600">
                {data.limits.canDisburse
                  ? 'A split above these caps is held whole in your salary account and never partially paid.'
                  : 'Complete KYC to unlock disbursement. Unverified accounts can configure wallets, beneficiaries and rules but cannot move money.'}
              </p>
            </Card>
          </div>

          {/* ------------------------------------------------ Right column (932px) */}
          <div className="min-w-0 flex-1">
            {/* Personal details */}
            <section>
              <h2 className={cn('py-2', SECTION_TITLE)}>Personal details</h2>
              <Card className="rounded-[20px] p-3.5">
                <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
                  <DesktopField label="First name" htmlFor="settings-first-name">
                    <Input
                      id="settings-first-name"
                      value={data.user.firstName}
                      readOnly
                      className={cn(INPUT, 'text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField label="Last name" htmlFor="settings-last-name">
                    <Input
                      id="settings-last-name"
                      value={data.user.lastName}
                      readOnly
                      className={cn(INPUT, 'text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField label="Email address" htmlFor="settings-email">
                    <Input
                      id="settings-email"
                      type="email"
                      value={data.user.email}
                      readOnly
                      autoComplete="email"
                      className={cn(INPUT, 'text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField
                    label="Phone Number"
                    htmlFor="settings-phone"
                    hint={`${dialFor(country)} · used for account security and verification routing.`}
                  >
                    <div className="flex h-[60px] overflow-hidden rounded-xl border border-[#d0d5dd] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                      <label htmlFor="settings-country" className="sr-only">
                        Country and calling code
                      </label>
                      <select
                        id="settings-country"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                        className="h-full border-r border-[#d0d5dd] bg-white pl-3.5 pr-1 text-[16px] text-[#344054] focus:outline-none"
                      >
                        {COUNTRIES.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.dial} {item.name}
                          </option>
                        ))}
                      </select>
                      <input
                        id="settings-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="803 456 7890"
                        className="h-full min-w-0 flex-1 bg-white px-3.5 text-[16px] text-[#101828] placeholder:text-[#667085] focus:outline-none"
                      />
                    </div>
                  </DesktopField>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    onClick={saveProfile}
                    loading={savingProfile}
                    className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-medium"
                  >
                    Save changes
                  </Button>
                </div>
              </Card>
            </section>

            {/* Salary Income Source */}
            <section className="mt-2">
              <h2 className={cn('py-2', SECTION_TITLE)}>Salary Income Source</h2>
              <Card className="rounded-[20px] p-3.5">
                <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
                  <DesktopField label="Employer" htmlFor="settings-employer">
                    <Input
                      id="settings-employer"
                      value="Not collected in this build"
                      readOnly
                      aria-readonly="true"
                      className={cn(INPUT, 'cursor-not-allowed bg-mist-50 text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField label="Currency" htmlFor="settings-currency">
                    <Input
                      id="settings-currency"
                      value="NGN — Nigerian Naira"
                      readOnly
                      aria-readonly="true"
                      className={cn(INPUT, 'cursor-not-allowed bg-mist-50 text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField
                    label="Monthly Salary Amount"
                    htmlFor="settings-monthly-salary"
                  >
                    <Input
                      id="settings-monthly-salary"
                      value="Confirmed from bank transfers"
                      readOnly
                      aria-readonly="true"
                      className={cn(INPUT, 'cursor-not-allowed bg-mist-50 text-[#667085]')}
                    />
                  </DesktopField>
                  <DesktopField
                    label="Expected Payday Day of Month"
                    htmlFor="settings-expected-day"
                    hint="Months without that day use the last calendar day."
                  >
                    <div className="relative">
                      <Select
                        id="settings-expected-day"
                        value={expectedDay}
                        onChange={(event) => setExpectedDay(event.target.value)}
                        className={cn(INPUT, 'appearance-none pr-10')}
                      >
                        <option value="">Not set</option>
                        {PAY_DAYS.map((day) => (
                          <option key={day} value={day}>
                            {ordinal(day)}
                          </option>
                        ))}
                      </Select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#464646]"
                        aria-hidden
                      />
                    </div>
                  </DesktopField>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-xl text-xs leading-relaxed text-ink-600">
                    Employer and monthly salary are not stored. Salary is confirmed from bank
                    transfers into your dedicated account.
                  </p>
                  <Button
                    onClick={saveDay}
                    loading={savingDay}
                    variant="secondary"
                    className="h-11 rounded-xl px-5 text-sm font-medium"
                  >
                    Save salary day
                  </Button>
                </div>
              </Card>
            </section>

            {/* Notifications */}
            <section className="mt-2">
              <h2 className={cn('py-2', SECTION_TITLE)}>Notifications</h2>
              <Card className="rounded-[20px] p-3.5">
                <div
                  className="inline-flex flex-wrap items-center gap-0 rounded-[14px] bg-[#f9f9f9] p-[3px]"
                  role="group"
                  aria-label="Notification channels"
                >
                  <span className="inline-flex h-[37px] items-center rounded-xl border border-white bg-brand-500/[0.05] px-3 text-[14px] font-medium leading-[150%] text-brand-700">
                    Email Notifications
                  </span>
                  <span
                    className="inline-flex h-[37px] items-center rounded-lg px-3 text-[14px] leading-[150%] text-[#888888]"
                    aria-disabled="true"
                    title="Not available in this build"
                  >
                    SMS Alerts
                  </span>
                  <span
                    className="inline-flex h-[37px] items-center rounded-lg px-3 text-[14px] leading-[150%] text-[#888888]"
                    aria-disabled="true"
                    title="Not available in this build"
                  >
                    Push Notifications
                  </span>
                </div>
                <div className="mt-2.5">
                  <ToggleRow
                    id="notify-transactions"
                    label="Transaction emails"
                    description="Salary received, split results, receipts and failed transfers."
                    checked={notifyTransactions}
                    onChange={setNotifyTransactions}
                  />
                  <ToggleRow
                    id="notify-summaries"
                    label="Summary emails"
                    description="Upcoming salary reminders and monthly split summaries."
                    checked={notifySummaries}
                    onChange={setNotifySummaries}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-ink-600">
                    Security and verification notices are always sent.
                  </p>
                  <Button
                    onClick={saveNotifications}
                    loading={savingNotifications}
                    variant="secondary"
                    className="h-11 rounded-xl px-5 text-sm font-medium"
                  >
                    Save preferences
                  </Button>
                </div>
              </Card>
            </section>

            {/* Security */}
            <section className="mt-2">
              <h2 className={cn('py-2', SECTION_TITLE)}>Security</h2>
              <Card className="rounded-[20px] p-3.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[16px] leading-[145%] text-black">Password</p>
                    <p className="text-[14px] leading-[145%] text-[#888888]">
                      Changing your password signs out other sessions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPasswordForm((open) => !open)}
                    aria-expanded={showPasswordForm}
                    aria-controls="password-form"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-brand-500 px-4 text-[14px] font-medium leading-4 text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
                  >
                    {showPasswordForm ? 'Close' : 'Change password'}
                  </button>
                </div>
                {showPasswordForm ? (
                  <div id="password-form" className="mt-4 grid gap-3 sm:grid-cols-3">
                    <DesktopField label="Current password" htmlFor="current-password">
                      <Input
                        id="current-password"
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                        className={INPUT}
                      />
                    </DesktopField>
                    <DesktopField
                      label="New password"
                      htmlFor="new-password-settings"
                      hint="At least 12 characters with upper, lower and a number."
                    >
                      <Input
                        id="new-password-settings"
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        className={INPUT}
                      />
                    </DesktopField>
                    <DesktopField label="Confirm new password" htmlFor="confirm-password-settings">
                      <Input
                        id="confirm-password-settings"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        className={INPUT}
                      />
                    </DesktopField>
                    <div className="sm:col-span-3 flex justify-end">
                      <Button
                        onClick={changePassword}
                        loading={savingPassword}
                        icon={<KeyRound className="h-4 w-4" />}
                        className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-medium"
                      >
                        Update password
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            </section>

            {/* Statements + data export (kept features) */}
            <section className="mt-2">
              <h2 className={cn('py-2', SECTION_TITLE)}>Statements</h2>
              <Card className="rounded-[20px] p-3.5">
                <p className="text-sm text-ink-600">
                  CSV or PDF. Totals reconcile with your transactions.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <DesktopField label="From" htmlFor="statement-from">
                    <Input
                      id="statement-from"
                      type="date"
                      value={statementFrom}
                      onChange={(event) => setStatementFrom(event.target.value)}
                      className={INPUT}
                    />
                  </DesktopField>
                  <DesktopField label="To" htmlFor="statement-to">
                    <Input
                      id="statement-to"
                      type="date"
                      value={statementTo}
                      onChange={(event) => setStatementTo(event.target.value)}
                      className={INPUT}
                    />
                  </DesktopField>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadStatement('csv')}
                    loading={downloading === 'csv'}
                    icon={<Download className="h-3.5 w-3.5" />}
                  >
                    CSV
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => downloadStatement('pdf')}
                    loading={downloading === 'pdf'}
                    icon={<FileText className="h-3.5 w-3.5" />}
                  >
                    PDF
                  </Button>
                </div>
              </Card>
            </section>

            <section className="mt-2">
              <h2 className={cn('py-2', SECTION_TITLE)}>Your data</h2>
              <Card className="rounded-[20px] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-ink-600">
                      Download a JSON copy of your profile, destinations, rules and transactions.
                    </p>
                    <div className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-ink-600">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                      Secrets, encrypted identifiers and raw webhook payloads are excluded from the
                      export.
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={exportData}
                    loading={exporting}
                    icon={<Download className="h-4 w-4" />}
                    className="h-11 rounded-xl px-5 text-sm font-medium"
                  >
                    Download data export
                  </Button>
                </div>
              </Card>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
