'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bell,
  Download,
  FileText,
  KeyRound,
  Landmark,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { formatMinor, normalisePhone, phoneSchema } from '@paysplit/shared';
import { api, errorMessage, saveBlob } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CopyButton,
  ErrorState,
  Field,
  InfoRow,
  Input,
  PageSkeleton,
  SectionHeading,
  Select,
  StatusBadge,
} from '@/components/ui';

const countries = [
  ['NG', 'Nigeria'],
  ['GH', 'Ghana'],
  ['KE', 'Kenya'],
  ['ZA', 'South Africa'],
  ['GB', 'United Kingdom'],
  ['US', 'United States'],
  ['CA', 'Canada'],
];

const days = Array.from({ length: 31 }, (_, index) => index + 1);

function ordinal(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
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
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 py-3.5">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink-950">{label}</span>
        <span
          id={`${id}-description`}
          className="mt-0.5 block text-xs leading-relaxed text-ink-600"
        >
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
          className="absolute inset-0 rounded-full bg-ink-200 transition peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2"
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

export default function SettingsPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const [country, setCountry] = useState('NG');
  const [phone, setPhone] = useState('');
  const [expectedDay, setExpectedDay] = useState('');
  const [notifyTransactions, setNotifyTransactions] = useState(true);
  const [notifySummaries, setNotifySummaries] = useState(true);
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

  useEffect(() => {
    if (!me.data) return;
    setCountry(me.data.profile.country ?? 'NG');
    setPhone(me.data.profile.phone ?? '');
    setExpectedDay(
      me.data.profile.expectedSalaryDay ? String(me.data.profile.expectedSalaryDay) : '',
    );
    setNotifyTransactions(me.data.notificationPreferences.notifyTransactions);
    setNotifySummaries(me.data.notificationPreferences.notifySummaries);
    const today = new Date();
    setStatementFrom(
      `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`,
    );
    setStatementTo(today.toISOString().slice(0, 10));
  }, [me.data]);

  if (me.isLoading) return <PageSkeleton />;
  if (me.isError || !me.data) return <ErrorState onRetry={() => me.refetch()} />;
  const data = me.data;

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
        timezone: 'Africa/Lagos',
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

  return (
    <div className="mx-auto max-w-[1120px]">
      <div className="mb-5">
        <h1 className="font-display text-[26px] font-semibold leading-tight text-ink-950 sm:text-[30px]">
          Profile &amp; Setting
        </h1>
        <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-xs">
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

      <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-b from-brand-50 via-brand-50/40 to-white p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white text-xl font-semibold text-brand-700 shadow-sm ring-1 ring-line">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-ink-950">
                    {data.user.firstName} {data.user.lastName}
                  </p>
                  <p className="mt-0.5 text-xs capitalize text-ink-600">
                    {data.limits.tier} account
                  </p>
                  <Badge
                    tone={data.kyc.status === 'approved' ? 'success' : 'pending'}
                    dot
                    className="mt-2"
                  >
                    KYC {data.kyc.status.replaceAll('_', ' ')}
                  </Badge>
                </div>
              </div>
              <dl className="mt-5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Account ID</dt>
                  <dd className="font-medium tabular-nums text-ink-950">{accountId}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Member since</dt>
                  <dd className="font-medium text-ink-950">{memberSince}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Email</dt>
                  <dd className="max-w-[170px] truncate font-medium text-ink-950">
                    {data.user.email}
                  </dd>
                </div>
              </dl>
              <ButtonLink href="/onboarding/kyc" variant="secondary" className="mt-5 w-full">
                {data.kyc.status === 'approved' ? 'View verification' : 'Complete verification'}
              </ButtonLink>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Account Details</h2>
                <p className="mt-0.5 text-xs text-ink-600">Dedicated salary collection account</p>
              </div>
              {copyableAccount ? (
                <CopyButton value={copyableAccount} label="Copy account details" />
              ) : null}
            </div>
            {salaryAccount ? (
              <div className="mt-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-600">
                  Account Number
                </p>
                <p className="mt-1 break-all font-display text-[26px] font-semibold leading-tight tracking-tight tabular-nums text-ink-950">
                  {salaryActive
                    ? (salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked)
                    : (salaryAccount.accountNumberMasked ?? '••••••••••')}
                </p>
                <dl className="mt-4 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-ink-600">Account Name</dt>
                    <dd className="font-medium text-ink-950">
                      {salaryAccount.accountName ?? 'PaySplit collection account'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-600">Bank Name</dt>
                    <dd className="font-medium text-ink-950">
                      {salaryAccount.bankName ?? 'Bank pending'}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center justify-between gap-3">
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
              <div className="mt-4 rounded-xl border border-dashed border-line bg-mist-50 p-4 text-sm text-ink-600">
                No salary account yet. Complete KYC and provisioning first.{' '}
                <Link
                  href="/onboarding/kyc"
                  className="font-semibold text-brand-700 hover:underline"
                >
                  Go to verification
                </Link>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading title="Account" description="Your login and verification state." />
            <dl className="mt-3">
              <InfoRow label="Email" value={data.user.email} />
              <InfoRow label="Role" value={<span className="capitalize">{data.user.role}</span>} />
              <InfoRow label="Email verified" value={data.user.emailVerified ? 'Yes' : 'No'} />
              <InfoRow label="KYC status" value={<StatusBadge status={data.kyc.status} />} />
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Disbursement limits"
              description="Verified-tier controls applied before every split runs."
            />
            <dl className="mt-3">
              <InfoRow
                label="Tier"
                value={<span className="capitalize">{data.limits.tier}</span>}
              />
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

          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Landmark className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-950">Need help?</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  Check the split breakdown, transaction detail or provider reference before
                  contacting support. Uncertain provider outcomes are reconciled, never guessed.
                </p>
                <Link
                  href="/transactions"
                  className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
                >
                  Open transactions <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Personal details"
              description="Name and email come from your account. Country and phone choose your verification route."
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
              <div className="sm:col-span-2">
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
              </div>
              <Field label="Phone number" htmlFor="settings-phone">
                <Input
                  id="settings-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </Field>
              <Field label="Country" htmlFor="settings-country">
                <Select
                  id="settings-country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                >
                  {countries.map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </Select>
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

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Salary income source"
              description="Used for reminders and the expected next salary date. It never triggers a split."
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="field-label">Currency</p>
                <div className="flex h-[42px] items-center rounded-xl border border-line bg-mist-50 px-3.5 text-sm font-medium text-ink-700">
                  NGN
                </div>
              </div>
              <Field
                label="Expected payday day of month"
                htmlFor="settings-expected-day"
                hint="Months without that day use the last calendar day."
              >
                <Select
                  id="settings-expected-day"
                  value={expectedDay}
                  onChange={(event) => setExpectedDay(event.target.value)}
                >
                  <option value="">Not set</option>
                  {days.map((day) => (
                    <option key={day} value={day}>
                      {ordinal(day)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={saveDay} loading={savingDay} variant="secondary">
                Save salary day
              </Button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Notifications"
              description="Security and verification notices are always sent."
            />
            <div
              className="mt-3 flex flex-wrap gap-1 rounded-xl border border-line bg-mist-50 p-1 text-xs"
              role="group"
              aria-label="Notification channels"
            >
              <span className="rounded-lg bg-white px-2.5 py-1.5 font-semibold text-ink-950 shadow-sm">
                Email notifications
              </span>
              <span
                className="px-2.5 py-1.5 text-ink-500"
                aria-disabled="true"
                title="Not available in this build"
              >
                SMS alerts
              </span>
              <span
                className="px-2.5 py-1.5 text-ink-500"
                aria-disabled="true"
                title="Not available in this build"
              >
                Push notifications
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
            <div className="mt-4 flex justify-end">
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

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Security"
              description="Changing your password signs out other sessions."
            />
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-mist-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-ink-600 ring-1 ring-line">
                  <KeyRound className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink-950">Password</p>
                  <p className="text-xs text-ink-600">
                    Use a unique password you do not use elsewhere.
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
              <div id="password-form" className="mt-4 space-y-3">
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
                <Button
                  onClick={changePassword}
                  loading={savingPassword}
                  icon={<KeyRound className="h-4 w-4" />}
                >
                  Update password
                </Button>
              </div>
            ) : null}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Statements"
              description="CSV or PDF. Totals reconcile with your transactions."
            />
            <div className="mt-4 grid grid-cols-2 gap-3">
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

          <Card className="p-5 sm:p-6">
            <SectionHeading
              title="Your data"
              description="Download a JSON copy of your profile, destinations, rules and transactions."
            />
            <Button
              className="mt-4"
              variant="secondary"
              onClick={exportData}
              loading={exporting}
              icon={<Download className="h-4 w-4" />}
            >
              Download data export
            </Button>
            <div className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
              Secrets, encrypted identifiers and raw webhook payloads are excluded from the export.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
