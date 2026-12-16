'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Download,
  FileText,
  KeyRound,
  Landmark,
  MapPin,
  Phone,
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
  Card,
  ErrorState,
  Field,
  InfoRow,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeading,
  Select,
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

  useEffect(() => {
    if (!me.data) return;
    setCountry(me.data.profile.country ?? 'NG');
    setPhone(me.data.profile.phone ?? '');
    setExpectedDay(me.data.profile.expectedSalaryDay ? String(me.data.profile.expectedSalaryDay) : '');
    setNotifyTransactions(me.data.notificationPreferences.notifyTransactions);
    setNotifySummaries(me.data.notificationPreferences.notifySummaries);
    const today = new Date();
    setStatementFrom(`${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, '0')}-01`);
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
      await api.profile.update({ country, phone: normalisePhone(country, phone), timezone: 'Africa/Lagos' });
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
      toast({ kind: 'error', title: 'Could not save preferences', description: errorMessage(error) });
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
      toast({ kind: 'success', title: 'Password changed', description: 'Sign in again with your new password.' });
      router.replace('/login');
    } catch (error) {
      toast({ kind: 'error', title: 'Could not change password', description: errorMessage(error) });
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

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Settings"
        description="Profile, salary account, expected dates, notifications and security."
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <Card className="p-6">
            <SectionHeading title="Profile" description="Your country selects the identity-verification route." />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Country" htmlFor="settings-country">
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
                  <Select id="settings-country" className="pl-10" value={country} onChange={(event) => setCountry(event.target.value)}>
                    {countries.map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </Select>
                </div>
              </Field>
              <Field label="Phone number" htmlFor="settings-phone">
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
                  <Input id="settings-phone" type="tel" className="pl-10" value={phone} onChange={(event) => setPhone(event.target.value)} />
                </div>
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={saveProfile} loading={savingProfile} icon={<Save className="h-4 w-4" />}>
                Save profile
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <SectionHeading
              title="Salary account"
              description="Your dedicated collection account and provisioning status."
              action={<Link href="/onboarding/salary-account" className="link text-sm">Manage</Link>}
            />
            {data.salaryAccount ? (
              <div className="mt-4 rounded-2xl border border-ink-950/5 bg-mist-50 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                    {data.salaryAccount.bankName ?? 'Collection account'}
                  </p>
                  <Badge tone={data.salaryAccount.status === 'active' ? 'success' : 'pending'} dot>
                    {data.salaryAccount.status}
                  </Badge>
                </div>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
                  {data.salaryAccount.accountNumber ?? data.salaryAccount.accountNumberMasked}
                </p>
                <p className="mt-0.5 text-sm text-ink-700">{data.salaryAccount.accountName}</p>
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-mist-50 p-4 text-sm text-ink-600">
                No salary account yet. Complete KYC and provisioning first.{' '}
                <Link href="/onboarding/kyc" className="link">Go to verification</Link>
              </p>
            )}
          </Card>

          <Card className="p-6">
            <SectionHeading title="Expected salary day" description="Informational only — a split only runs after a confirmed salary payment." />
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Day of month" htmlFor="settings-expected-day" hint="1–31. Months without that day use the last calendar day.">
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
                  <Input
                    id="settings-expected-day"
                    type="number"
                    min={1}
                    max={31}
                    className="pl-10"
                    value={expectedDay}
                    onChange={(event) => setExpectedDay(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                  />
                </div>
              </Field>
              <Button onClick={saveDay} loading={savingDay} variant="secondary">
                Update day
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <SectionHeading title="Notification preferences" description="Security and verification notices are always sent." />
            <div className="mt-4 space-y-3">
              <label className="flex items-start justify-between gap-4 rounded-xl border border-ink-950/5 p-3">
                <span>
                  <span className="text-sm font-semibold">Transaction emails</span>
                  <span className="mt-0.5 block text-xs text-ink-600">Salary received, split results, receipts and failed transfers.</span>
                </span>
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4"
                  checked={notifyTransactions}
                  onChange={(event) => setNotifyTransactions(event.target.checked)}
                  aria-label="Transaction emails"
                />
              </label>
              <label className="flex items-start justify-between gap-4 rounded-xl border border-ink-950/5 p-3">
                <span>
                  <span className="text-sm font-semibold">Summary emails</span>
                  <span className="mt-0.5 block text-xs text-ink-600">Upcoming salary reminders and monthly split summaries.</span>
                </span>
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4"
                  checked={notifySummaries}
                  onChange={(event) => setNotifySummaries(event.target.checked)}
                  aria-label="Summary emails"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <Button onClick={saveNotifications} loading={savingNotifications} variant="secondary" icon={<Bell className="h-4 w-4" />}>
                Save preferences
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <SectionHeading title="Account" />
            <dl className="mt-3">
              <InfoRow label="Email" value={data.user.email} />
              <InfoRow label="Role" value={<span className="capitalize">{data.user.role}</span>} />
              <InfoRow label="Email verified" value={data.user.emailVerified ? 'Yes' : 'No'} />
              <InfoRow label="KYC status" value={<span className="capitalize">{data.kyc.status.replaceAll('_', ' ')}</span>} />
            </dl>
          </Card>

          <Card className="p-6">
            <SectionHeading
              title="Disbursement limits"
              description="Verified-tier controls applied before every split runs."
            />
            <dl className="mt-3">
              <InfoRow label="Tier" value={<span className="capitalize">{data.limits.tier}</span>} />
              <InfoRow
                label="Per beneficiary transfer"
                value={<span className="tabular-nums">{formatMinor(data.limits.maxPerTransfer)}</span>}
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

          <Card className="p-6">
            <SectionHeading title="Change password" description="Changing your password signs out other sessions." />
            <div className="mt-4 space-y-3">
              <Field label="Current password" htmlFor="current-password">
                <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
              </Field>
              <Field label="New password" htmlFor="new-password-settings" hint="At least 12 characters with upper, lower and a number.">
                <Input id="new-password-settings" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              </Field>
              <Field label="Confirm new password" htmlFor="confirm-password-settings">
                <Input id="confirm-password-settings" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
              </Field>
              <Button onClick={changePassword} loading={savingPassword} icon={<KeyRound className="h-4 w-4" />}>
                Update password
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <SectionHeading title="Statements" description="CSV or PDF. Totals reconcile with your transactions." />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="statement-from">
                <Input id="statement-from" type="date" value={statementFrom} onChange={(event) => setStatementFrom(event.target.value)} />
              </Field>
              <Field label="To" htmlFor="statement-to">
                <Input id="statement-to" type="date" value={statementTo} onChange={(event) => setStatementTo(event.target.value)} />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => downloadStatement('csv')} loading={downloading === 'csv'} icon={<Download className="h-3.5 w-3.5" />}>
                CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={() => downloadStatement('pdf')} loading={downloading === 'pdf'} icon={<FileText className="h-3.5 w-3.5" />}>
                PDF
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <SectionHeading title="Your data" description="Download a JSON copy of your profile, destinations, rules and transactions." />
            <Button className="mt-4" variant="secondary" onClick={exportData} loading={exporting} icon={<Download className="h-4 w-4" />}>
              Download data export
            </Button>
            <div className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              Secrets, encrypted identifiers and raw webhook payloads are excluded from the export.
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-mist-100 text-ink-600">
                <Landmark className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">Need help?</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  Check the split breakdown, transaction detail or provider reference before contacting
                  support. Uncertain provider outcomes are reconciled, never guessed.
                </p>
                <Link href="/transactions" className="link mt-2 inline-flex items-center gap-1 text-sm">
                  Open transactions <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
