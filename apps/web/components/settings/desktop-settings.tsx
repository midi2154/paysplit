'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Briefcase,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  PiggyBank,
  Plane,
  Save,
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
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Field,
  InfoRow,
  Input,
  SectionHeading,
  Select,
  StatusBadge,
} from '@/components/ui';
import { COUNTRIES, PAY_DAYS, dialFor, ordinal } from './mobile-ui';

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
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 py-3.5">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink-950">{label}</span>
        <span id={`${id}-description`} className="mt-0.5 block text-xs leading-relaxed text-ink-600">
          {description}
        </span>
      </span>
      <span className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={`${id}-description`}
        />
        <span
          className="absolute inset-0 rounded-full bg-ink-300 transition peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-700 peer-focus-visible:ring-offset-2"
          aria-hidden
        />
        <span
          className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5"
          aria-hidden
        />
      </span>
    </label>
  );
}

function walletVisual(category: string): { icon: ReactNode; classes: string } {
  switch (category) {
    case 'savings':
      return { icon: <PiggyBank className="h-5 w-5" />, classes: 'bg-brand-50 text-brand-700' };
    case 'emergency':
      return { icon: <Activity className="h-5 w-5" />, classes: 'bg-red-50 text-red-700' };
    case 'rent':
      return { icon: <Home className="h-5 w-5" />, classes: 'bg-amber-50 text-amber-800' };
    case 'bills':
      return { icon: <FileText className="h-5 w-5" />, classes: 'bg-sky-50 text-sky-800' };
    case 'education':
      return { icon: <GraduationCap className="h-5 w-5" />, classes: 'bg-indigo-50 text-indigo-800' };
    case 'travel':
      return { icon: <Plane className="h-5 w-5" />, classes: 'bg-teal-50 text-teal-800' };
    case 'investment':
      return { icon: <Briefcase className="h-5 w-5" />, classes: 'bg-purple-50 text-purple-800' };
    default:
      return { icon: <Tag className="h-5 w-5" />, classes: 'bg-ink-100 text-ink-700' };
  }
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 px-1 text-[17px] font-medium text-ink-950">{children}</h2>;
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
  const accountId = `PS-${data.user.id.slice(0, 8).toUpperCase()}`;
  const initials =
    `${data.user.firstName.slice(0, 1)}${data.user.lastName.slice(0, 1)}`.toUpperCase();
  const copyableAccount =
    salaryActive && salaryAccount?.accountNumber
      ? `${salaryAccount.accountNumber}\n${salaryAccount.bankName ?? ''}\n${salaryAccount.accountName ?? ''}`
      : null;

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

      <div className="rounded-[24px] border border-line bg-white p-4">
        <div className="grid gap-5 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
          {/* Left column */}
          <div className="space-y-4">
            <Card className="overflow-hidden rounded-2xl">
              <div className="bg-gradient-to-b from-brand-50 via-brand-50/40 to-white p-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-white text-2xl font-semibold text-brand-700 shadow-sm ring-1 ring-line">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[26px] font-semibold leading-tight text-ink-950">
                      {data.user.firstName} {data.user.lastName}
                    </p>
                    <p className="mt-0.5 text-sm capitalize text-ink-600">
                      {data.limits.tier} account
                    </p>
                    <Badge
                      tone={data.kyc.status === 'approved' ? 'success' : 'pending'}
                      dot
                      className="mt-1.5"
                    >
                      KYC {data.kyc.status.replaceAll('_', ' ')}
                    </Badge>
                  </div>
                </div>
                <div className="my-4 border-t border-line/80" />
                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-600">Account ID:</dt>
                    <dd className="flex items-center gap-1.5 font-medium tabular-nums text-ink-950">
                      {accountId}
                      <button
                        type="button"
                        onClick={copyAccountId}
                        aria-label="Copy account ID"
                        className="grid h-7 w-7 place-items-center rounded-md text-ink-950 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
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
                    <dt className="text-ink-600">Member since:</dt>
                    <dd className="font-medium text-ink-950">{memberSince}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-600">Email:</dt>
                    <dd className="max-w-[190px] truncate font-medium text-ink-950">
                      {data.user.email}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  disabled
                  aria-describedby="photo-unavailable"
                  className="mt-5 h-[52px] w-full cursor-not-allowed rounded-xl border border-brand-200 bg-white/70 text-sm font-medium text-ink-500"
                >
                  Change profile photo
                </button>
                <p id="photo-unavailable" className="mt-1.5 text-center text-[11px] text-ink-600">
                  Profile photo upload is not available in this build.
                </p>
                <ButtonLink
                  href="/onboarding/kyc"
                  variant="secondary"
                  className="mt-3 w-full rounded-xl"
                >
                  {data.kyc.status === 'approved' ? 'View verification' : 'Complete verification'}
                </ButtonLink>
              </div>
            </Card>

            <Card className="rounded-2xl p-4">
              <h2 className="text-[17px] font-medium text-ink-950">Account Details</h2>
              {salaryAccount ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-line">
                  <div className="border-b border-[#ebf6fe] bg-gradient-to-br from-[#eaf6ff] via-white to-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-ink-950">Account Number:</p>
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
                          className="grid h-8 w-8 place-items-center rounded-lg text-ink-950 transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <Copy className="h-4 w-4" aria-hidden />
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1 break-all font-display text-[34px] font-bold leading-tight tracking-tight tabular-nums text-ink-950">
                      {salaryActive
                        ? (salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked)
                        : (salaryAccount.accountNumberMasked ?? '••••••••••')}
                    </p>
                    {!salaryActive ? (
                      <div className="mt-2">
                        <StatusBadge status={salaryAccount.status} />
                      </div>
                    ) : null}
                  </div>
                  <dl className="space-y-3 p-4">
                    <div>
                      <dt className="text-xs text-[#8e8e8e]">Account Name:</dt>
                      <dd className="mt-0.5 text-sm font-medium text-ink-950">
                        {salaryAccount.accountName ?? 'PaySplit collection account'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#8e8e8e]">Bank Name:</dt>
                      <dd className="mt-0.5 text-sm font-medium text-ink-950">
                        {salaryAccount.bankName ?? 'Bank pending'}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
                    <StatusBadge status={salaryAccount.status} />
                    <Link
                      href="/onboarding/salary-account"
                      className="text-xs font-semibold text-brand-700 hover:underline"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-line bg-mist-50 p-4 text-sm text-ink-600">
                  No salary account yet. Complete KYC and provisioning first.{' '}
                  <Link href="/onboarding/kyc" className="font-semibold text-brand-700 hover:underline">
                    Go to verification
                  </Link>
                </div>
              )}
            </Card>

            <Card className="rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-medium text-ink-950">Wallets</h2>
                <Link
                  href="/wallets"
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  View all
                </Link>
              </div>
              {wallets === undefined ? (
                <div className="mt-3 space-y-2" aria-busy="true" aria-label="Loading wallets">
                  <div className="skeleton h-12 rounded-xl" />
                  <div className="skeleton h-12 rounded-xl" />
                </div>
              ) : wallets.length > 0 ? (
                <ul className="mt-2 space-y-1">
                  {wallets.slice(0, 3).map((wallet) => {
                    const visual = walletVisual(wallet.category);
                    return (
                      <li key={wallet.id}>
                        <Link
                          href={`/wallets/${wallet.id}`}
                          className="flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-mist-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                        >
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${visual.classes}`}
                            aria-hidden
                          >
                            {visual.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink-950">
                              {wallet.name}
                            </span>
                            <span className="block text-xs text-ink-600">
                              {CATEGORY_LABELS[wallet.category] ?? wallet.category}
                            </span>
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-ink-950">
                            {formatMinor(wallet.balance)}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-line bg-mist-50 p-4 text-sm text-ink-600">
                  No wallets yet.{' '}
                  <Link href="/wallets/new" className="font-semibold text-brand-700 hover:underline">
                    Create a wallet
                  </Link>
                </div>
              )}
            </Card>

            <Card className="rounded-2xl p-4">
              <h2 className="text-[17px] font-medium text-ink-950">Here to help</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Questions about your account? Check the split breakdown, transaction detail or
                provider reference before contacting support. Uncertain provider outcomes are
                reconciled, never guessed.
              </p>
              <Link
                href="/transactions"
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
              >
                Open transactions <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </Card>

            <Card className="rounded-2xl p-4">
              <SectionHeading
                title="Account & limits"
                description="Verified-tier controls applied before every split runs."
              />
              <dl className="mt-2">
                <InfoRow label="Email" value={data.user.email} />
                <InfoRow label="Role" value={<span className="capitalize">{data.user.role}</span>} />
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
                  ? 'KYC-approved tier. A split above these caps is held whole in your salary account and never partially paid.'
                  : 'Complete KYC to unlock disbursement. Unverified accounts can configure wallets, beneficiaries and rules but cannot move money.'}
              </p>
            </Card>
          </div>

          {/* Right column */}
          <div className="min-w-0 space-y-5">
            <section>
              <SectionTitle>Personal details</SectionTitle>
              <Card className="rounded-2xl p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First name" htmlFor="settings-first-name">
                    <Input
                      id="settings-first-name"
                      value={data.user.firstName}
                      readOnly
                      className="bg-mist-50 text-ink-600"
                    />
                  </Field>
                  <Field label="Last name" htmlFor="settings-last-name">
                    <Input
                      id="settings-last-name"
                      value={data.user.lastName}
                      readOnly
                      className="bg-mist-50 text-ink-600"
                    />
                  </Field>
                  <Field label="Email address" htmlFor="settings-email">
                    <Input
                      id="settings-email"
                      type="email"
                      value={data.user.email}
                      readOnly
                      autoComplete="email"
                      className="bg-mist-50 text-ink-600"
                    />
                  </Field>
                  <Field
                    label="Phone Number"
                    htmlFor="settings-phone"
                    hint={`${dialFor(country)} · used for account security and verification routing.`}
                  >
                    <div className="flex h-[42px] overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                      <label htmlFor="settings-country" className="sr-only">
                        Country and calling code
                      </label>
                      <select
                        id="settings-country"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                        className="h-full border-r border-line bg-white pl-3 pr-1 text-sm text-ink-950 focus:outline-none"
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
                        className="h-full min-w-0 flex-1 bg-white px-3 text-[15px] text-ink-950 placeholder:text-ink-400 focus:outline-none"
                      />
                    </div>
                  </Field>
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    onClick={saveProfile}
                    loading={savingProfile}
                    icon={<Save className="h-4 w-4" />}
                  >
                    Save changes
                  </Button>
                </div>
              </Card>
            </section>

            <section>
              <SectionTitle>Salary Income Source</SectionTitle>
              <Card className="rounded-2xl p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="field-label">Currency</p>
                    <div className="flex h-[42px] items-center rounded-xl border border-line bg-mist-50 px-3.5 text-sm font-medium text-ink-700">
                      NGN
                    </div>
                  </div>
                  <Field
                    label="Expected Payday Day of Month"
                    htmlFor="settings-expected-day"
                    hint="Months without that day use the last calendar day."
                  >
                    <Select
                      id="settings-expected-day"
                      value={expectedDay}
                      onChange={(event) => setExpectedDay(event.target.value)}
                    >
                      <option value="">Not set</option>
                      {PAY_DAYS.map((day) => (
                        <option key={day} value={day}>
                          {ordinal(day)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <p className="mt-3 rounded-xl border border-line bg-mist-50 px-3 py-2 text-xs leading-relaxed text-ink-600">
                  Employer and monthly salary amount are not stored in this build. Salary is
                  confirmed from bank transfers into your dedicated account.
                </p>
                <div className="mt-4 flex justify-end">
                  <Button onClick={saveDay} loading={savingDay} variant="secondary">
                    Save salary day
                  </Button>
                </div>
              </Card>
            </section>

            <section>
              <SectionTitle>Notifications</SectionTitle>
              <Card className="rounded-2xl p-4">
                <div
                  className="flex flex-wrap gap-1 rounded-xl border border-line bg-mist-50 p-1 text-xs"
                  role="group"
                  aria-label="Notification channels"
                >
                  <span className="rounded-lg bg-white px-2.5 py-1.5 font-semibold text-ink-950 shadow-sm">
                    Email Notifications
                  </span>
                  <span
                    className="px-2.5 py-1.5 text-ink-500"
                    aria-disabled="true"
                    title="Not available in this build"
                  >
                    SMS Alerts
                  </span>
                  <span
                    className="px-2.5 py-1.5 text-ink-500"
                    aria-disabled="true"
                    title="Not available in this build"
                  >
                    Push Notifications
                  </span>
                </div>
                <div className="mt-2 divide-y divide-line">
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
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-ink-600">Security and verification notices are always sent.</p>
                  <Button
                    onClick={saveNotifications}
                    loading={savingNotifications}
                    variant="secondary"
                    icon={<Bell className="h-4 w-4" />}
                  >
                    Save preferences
                  </Button>
                </div>
              </Card>
            </section>

            <section>
              <SectionTitle>Security</SectionTitle>
              <Card className="rounded-2xl p-4">
                <div className="flex flex-col gap-3 rounded-xl border border-line bg-mist-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-ink-600 ring-1 ring-line">
                      <KeyRound className="h-4 w-4" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink-950">Password</p>
                      <p className="text-xs text-ink-600">
                        Changing your password signs out other sessions.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowPasswordForm((open) => !open)}
                    aria-expanded={showPasswordForm}
                    aria-controls="password-form"
                    icon={<KeyRound className="h-4 w-4" />}
                  >
                    {showPasswordForm ? 'Close' : 'Change password'}
                  </Button>
                </div>
                {showPasswordForm ? (
                  <div id="password-form" className="mt-4 grid gap-3 sm:grid-cols-3">
                    <Field label="Current password" htmlFor="current-password">
                      <Input
                        id="current-password"
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                      />
                    </Field>
                    <Field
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
                      />
                    </Field>
                    <Field label="Confirm new password" htmlFor="confirm-password-settings">
                      <Input
                        id="confirm-password-settings"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                    </Field>
                    <div className="sm:col-span-3 flex justify-end">
                      <Button
                        onClick={changePassword}
                        loading={savingPassword}
                        icon={<KeyRound className="h-4 w-4" />}
                      >
                        Update password
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            </section>

            <section>
              <SectionTitle>Statements</SectionTitle>
              <Card className="rounded-2xl p-4">
                <p className="text-sm text-ink-600">
                  CSV or PDF. Totals reconcile with your transactions.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="From" htmlFor="statement-from">
                    <Input
                      id="statement-from"
                      type="date"
                      value={statementFrom}
                      onChange={(event) => setStatementFrom(event.target.value)}
                    />
                  </Field>
                  <Field label="To" htmlFor="statement-to">
                    <Input
                      id="statement-to"
                      type="date"
                      value={statementTo}
                      onChange={(event) => setStatementTo(event.target.value)}
                    />
                  </Field>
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

            <section>
              <SectionTitle>Your data</SectionTitle>
              <Card className="rounded-2xl p-4">
                <p className="text-sm text-ink-600">
                  Download a JSON copy of your profile, destinations, rules and transactions.
                </p>
                <Button
                  className="mt-3"
                  variant="secondary"
                  onClick={exportData}
                  loading={exporting}
                  icon={<Download className="h-4 w-4" />}
                >
                  Download data export
                </Button>
                <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-600">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                  Secrets, encrypted identifiers and raw webhook payloads are excluded from the
                  export.
                </div>
              </Card>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
