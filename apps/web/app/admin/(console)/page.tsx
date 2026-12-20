'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Eye,
  Scale,
  Upload,
} from 'lucide-react';
import {
  useAdminOverview,
  useAdminPayIns,
  useAdminReconciliation,
  useAdminSalaryPayments,
  useAdminUsers,
  useMe,
} from '@/lib/hooks';
import { ButtonLink, ErrorState, PageSkeleton, Skeleton, cn } from '@/components/ui';
import { AdminMetric, AdminPanel, AdminTable } from '@/components/admin-shell';
import {
  AdminPanelLink,
  AdminPill,
  AdminSearch,
  AdminStatusPill,
  AdminTablePanel,
  formatDateTime,
  formatMoney,
  formatShortDate,
} from '@/components/admin/admin-ui';
import type { AdminUserRow, KycStatus } from '@paysplit/shared';

const adminTh = 'px-3.5 py-3 text-left text-[13px] font-normal leading-[19px] text-[#555653]';
const adminThSm = 'px-3.5 py-3 text-left text-xs font-normal text-[#555653]';
const adminTd = 'px-3.5 align-middle text-sm text-ink-950';
const adminTdBuddy = 'border-b border-line last:border-0';

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function todayLabel(date: Date): { weekday: string; rest: string } {
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date);
  const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(date);
  const day = date.getDate();
  const mod100 = day % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? 'th'
      : day % 10 === 1
        ? 'st'
        : day % 10 === 2
          ? 'nd'
          : day % 10 === 3
            ? 'rd'
            : 'th';
  return { weekday, rest: `${month} ${day}${suffix}, ${date.getFullYear()}` };
}

function kycText(status: KycStatus): string {
  switch (status) {
    case 'approved':
      return 'Verified';
    case 'in_progress':
    case 'pending_review':
      return 'Pending';
    case 'action_required':
      return 'Action required';
    case 'rejected':
      return 'Rejected';
    case 'reverification_required':
      return 'Re-verification';
    default:
      return 'Not started';
  }
}

export default function AdminOverviewPage() {
  const me = useMe();
  const overview = useAdminOverview();
  const payIns = useAdminPayIns();
  const recon = useAdminReconciliation();
  const users = useAdminUsers('');
  const salary = useAdminSalaryPayments();

  const [today, setToday] = useState<{ greeting: string; weekday: string; rest: string } | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [salaryQuery, setSalaryQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    const now = new Date();
    setToday({ greeting: greetingFor(now), ...todayLabel(now) });
  }, []);

  const recentUsers = useMemo(() => {
    const items = users.data?.items ?? [];
    const needle = userQuery.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((user: AdminUserRow) =>
      `${user.name} ${user.email}`.toLowerCase().includes(needle),
    );
  }, [users.data, userQuery]);

  const recentSalary = useMemo(() => {
    const items = salary.data?.items ?? [];
    const needle = salaryQuery.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((payment) =>
      `${payment.userName} ${payment.userEmail} ${payment.providerRef}`
        .toLowerCase()
        .includes(needle),
    );
  }, [salary.data, salaryQuery]);

  if (overview.isLoading) return <PageSkeleton />;
  if (overview.isError || !overview.data) return <ErrorState onRetry={() => overview.refetch()} />;
  const data = overview.data;
  const firstName = me.data?.user.firstName;
  const unresolved = recon.data?.findings.filter((finding) => !finding.resolvedAt) ?? [];
  const verificationRate =
    data.totalUsers > 0 ? Math.round((data.verifiedUsers / data.totalUsers) * 100) : 0;

  const shownUsers = recentUsers.slice(0, 7);
  const shownSalary = recentSalary.slice(0, 7);
  const allChecked = shownUsers.length > 0 && shownUsers.every((user) => selected.has(user.id));
  const toggleAll = () => {
    setSelected(() => {
      if (allChecked) return new Set();
      return new Set(shownUsers.map((user) => user.id));
    });
  };
  const toggleOne = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div>
      <header className="px-4 pb-0 pt-5 lg:px-9">
        <div className="px-4">
          <h1 className="font-display text-[38px] font-normal leading-[44px] tracking-[-0.01em] text-black">
            {today
              ? `${today.greeting}, ${firstName ?? 'Admin'}!`
              : `Welcome${firstName ? `, ${firstName}` : ''}!`}
          </h1>
          <p className="mt-3 text-base leading-[19px]">
            {today ? (
              <>
                <span className="font-medium text-black">{today.weekday},</span>{' '}
                <span className="text-[#555653]">{today.rest}</span>
              </>
            ) : (
              '\u00A0'
            )}
          </p>
        </div>
      </header>

      <div className="grid gap-5 px-4 pb-5 pt-5 sm:grid-cols-2 lg:px-9 xl:grid-cols-4">
        <AdminMetric
          label="Total Users"
          value={data.totalUsers}
          hint="Enrolled Employees"
          action="Browse/view all"
          href="/admin/users"
        />
        <AdminMetric
          label="Verified Users"
          value={data.verifiedUsers}
          hint={`${verificationRate}% verification rate`}
          href="/admin/users"
        />
        <AdminMetric
          label="Pending Verification"
          value={data.unverifiedUsers}
          hint="Pending compliance ID review"
          href="/admin/users"
        />
        <AdminMetric
          label="Total Salary Paid"
          value={formatMoney(data.totalSalaryPaid)}
          hint={`disbursed to ${data.totalExecutions} employee${data.totalExecutions === 1 ? '' : 's'}`}
          href="/admin/salary"
        />
      </div>

      <div className="mx-4 lg:mx-5">
        {unresolved.length > 0 ? (
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#FFE2BD] bg-[#FFF4E5] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8A4B0F]" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-ink-950">
                  {unresolved.length} unresolved reconciliation finding
                  {unresolved.length === 1 ? '' : 's'}
                </p>
                <p className="mt-0.5 text-sm text-[#6E3B0C]">
                  Review provider-versus-ledger differences and stuck transfers.
                </p>
              </div>
            </div>
            <ButtonLink href="/admin/reconciliation" size="sm" variant="secondary">
              Review now
            </ButtonLink>
          </div>
        ) : (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#D6E8F5] bg-[#EAF6FF] px-4 py-3 text-sm text-ink-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-700" aria-hidden />
            <span>
              No unresolved reconciliation findings
              {recon.data?.runs.length
                ? ` (last run ${formatDateTime(recon.data.runs[0]!.startedAt)})`
                : ''}
              .
            </span>
          </div>
        )}
      </div>

      <section className="mx-4 rounded-[32px] border border-line bg-white p-4 lg:mx-5">
        <div className="grid gap-4 xl:grid-cols-2">
          <AdminTablePanel
            title="Recent Users"
            action={
              <AdminSearch
                label="Search recent users"
                placeholder="Search"
                value={userQuery}
                onChange={setUserQuery}
              />
            }
            footer={
              <>
                <span className="text-sm text-[#6B6B6B]">
                  {selected.size > 0
                    ? `${selected.size} selected`
                    : `Showing ${shownUsers.length} of ${recentUsers.length} activity entries`}
                </span>
                <AdminPanelLink href="/admin/users">View Full List</AdminPanelLink>
              </>
            }
          >
            {users.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-12" />
                ))}
              </div>
            ) : users.isError ? (
              <div className="p-5 text-sm text-ink-600">
                Could not load recent users.{' '}
                <button
                  type="button"
                  onClick={() => users.refetch()}
                  className="font-medium text-brand-700 hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : shownUsers.length === 0 ? (
              <p className="p-5 text-sm text-ink-600">
                {userQuery ? 'No users match this search.' : 'No users have signed up yet.'}
              </p>
            ) : (
              <AdminTable minWidth={600} caption="Recent users" className="text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={cn(adminTh, 'w-[42px] pr-0')}>
                      <input
                        type="checkbox"
                        aria-label="Select all recent users"
                        checked={allChecked}
                        onChange={toggleAll}
                        className="h-3.5 w-3.5 rounded-[3px] border-line accent-brand-700"
                      />
                    </th>
                    <th className={adminTh}>Employee</th>
                    <th className={adminThSm}>Joined</th>
                    <th className={adminThSm}>Verification</th>
                    <th className={adminThSm}>Status</th>
                    <th className={cn(adminThSm, 'text-right')}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shownUsers.map((user) => (
                    <tr key={user.id} className={cn(adminTdBuddy, 'hover:bg-[#FBFDFF]')}>
                      <td className={cn(adminTd, 'w-[42px] py-[13px] pr-0')}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${user.name}`}
                          checked={selected.has(user.id)}
                          onChange={() => toggleOne(user.id)}
                          className="h-3.5 w-3.5 rounded-[3px] border-line accent-brand-700"
                        />
                      </td>
                      <td className={cn(adminTd, 'py-[13px]')}>
                        <p className="text-sm leading-[17px] text-ink-950">{user.name}</p>
                        <p className="mt-1.5 truncate text-xs leading-[15px] text-[#6B6B6B]">
                          {user.email}
                        </p>
                      </td>
                      <td className={cn(adminTd, 'whitespace-nowrap py-[13px]')}>
                        {formatShortDate(user.createdAt)}
                      </td>
                      <td className={cn(adminTd, 'whitespace-nowrap py-[13px]')}>
                        {kycText(user.kycStatus)}
                      </td>
                      <td className={cn(adminTd, 'py-[13px]')}>
                        <AdminPill tone={user.eligibleForPayIn ? 'success' : 'neutral'}>
                          {user.eligibleForPayIn ? 'Active' : 'Inactive'}
                        </AdminPill>
                      </td>
                      <td className={cn(adminTd, 'py-[13px] text-right')}>
                        <Link
                          href={`/admin/users/${user.id}`}
                          aria-label={`View ${user.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#464646] hover:bg-ink-50 hover:text-ink-950"
                        >
                          <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminTablePanel>

          <AdminTablePanel
            title="Recent Salary payment"
            action={
              <AdminSearch
                label="Search recent salary payments"
                placeholder="Search"
                value={salaryQuery}
                onChange={setSalaryQuery}
              />
            }
            footer={
              <>
                <span className="text-sm text-[#6B6B6B]">
                  Showing {shownSalary.length} of {recentSalary.length} activity entries
                </span>
                <AdminPanelLink href="/admin/salary">View Full Ledger</AdminPanelLink>
              </>
            }
          >
            {salary.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-12" />
                ))}
              </div>
            ) : salary.isError ? (
              <div className="p-5 text-sm text-ink-600">
                Could not load salary payments.{' '}
                <button
                  type="button"
                  onClick={() => salary.refetch()}
                  className="font-medium text-brand-700 hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : shownSalary.length === 0 ? (
              <p className="p-5 text-sm text-ink-600">
                {salaryQuery
                  ? 'No salary payments match this search.'
                  : 'No confirmed salary payments yet.'}
              </p>
            ) : (
              <AdminTable minWidth={620} caption="Recent salary payments" className="text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={adminTh}>Employee</th>
                    <th className={adminTh}>Pay ID</th>
                    <th className={adminThSm}>Status</th>
                    <th className={adminThSm}>Amount</th>
                    <th className={cn(adminThSm, 'text-right')}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shownSalary.map((payment) => (
                    <tr key={payment.id} className="border-b border-line last:border-0 hover:bg-[#FBFDFF]">
                      <td className={cn(adminTd, 'py-[13px]')}>
                        <div className="flex items-center gap-2.5">
                          <span
                            className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-brand-500"
                            aria-hidden
                          >
                            <Banknote className="h-[18px] w-[18px]" strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm leading-[17px] text-ink-950">
                              {payment.userName}
                            </p>
                            <p className="mt-1.5 truncate text-xs leading-[15px] text-[#6B6B6B]">
                              {payment.userEmail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td
                        className={cn(adminTd, 'whitespace-nowrap py-[13px] text-sm')}
                        title={payment.providerRef}
                      >
                        {payment.providerRef.length > 18
                          ? `${payment.providerRef.slice(0, 16)}…`
                          : payment.providerRef}
                      </td>
                      <td className={cn(adminTd, 'py-[13px]')}>
                        <AdminStatusPill status={payment.status} />
                      </td>
                      <td
                        className={cn(
                          adminTd,
                          'whitespace-nowrap py-[13px] font-medium text-brand-700',
                        )}
                      >
                        -{formatMoney(payment.amount)}
                      </td>
                      <td className={cn(adminTd, 'py-[13px] text-right')}>
                        <Link
                          href={`/admin/users/${payment.userId}`}
                          aria-label={`View ${payment.userName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#464646] hover:bg-ink-50 hover:text-ink-950"
                        >
                          <Upload className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminTablePanel>
        </div>
      </section>

      <div className="mx-4 mt-4 grid gap-4 lg:mx-5 xl:grid-cols-[1.4fr_1fr]">
        <AdminPanel
          title="Recent admin pay-in runs"
          description="Sandbox salary credits initiated from this console."
          action={
            <Link
              href="/admin/payins"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              View all <ArrowRight className="h-4 w-4 text-brand-500" aria-hidden />
            </Link>
          }
          bodyClassName="p-0"
        >
          {payIns.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12" />
              ))}
            </div>
          ) : payIns.data?.length ? (
            <AdminTable minWidth={560} caption="Recent admin pay-in runs">
              <thead>
                <tr className="border-b border-line">
                  <th className={adminTh}>User</th>
                  <th className={adminThSm}>Amount</th>
                  <th className={adminThSm}>Status</th>
                  <th className={adminThSm}>Date</th>
                </tr>
              </thead>
              <tbody>
                {payIns.data.slice(0, 5).map((run) => (
                  <tr key={run.salaryPaymentId} className="border-b border-line last:border-0">
                    <td className={cn(adminTd, 'py-3')}>
                      <p className="text-ink-950">{run.userName}</p>
                      <p className="mt-0.5 truncate text-xs text-[#6B6B6B]">{run.providerRef}</p>
                    </td>
                    <td className={cn(adminTd, 'whitespace-nowrap py-3 font-medium tabular-nums')}>
                      {formatMoney(run.amount)}
                    </td>
                    <td className={cn(adminTd, 'py-3')}>
                      <AdminStatusPill status={run.status} />
                    </td>
                    <td className={cn(adminTd, 'whitespace-nowrap py-3 text-xs text-[#6B6B6B]')}>
                      {formatDateTime(run.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          ) : (
            <div className="p-5">
              <p className="rounded-xl bg-[#F9F9F9] p-4 text-sm text-ink-600">
                No admin pay-ins yet. Open a verified user and run a sandbox pay-in.
              </p>
            </div>
          )}
        </AdminPanel>

        <div className="grid gap-4">
          <AdminPanel title="Reconciliation">
            <div className="flex items-center gap-2 text-sm text-ink-600">
              <Scale className="h-4 w-4 text-brand-700" aria-hidden />
              Provider versus ledger
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              Provider wallet balances are compared with ledger-backed holdings. Mismatches and stale
              transfers are surfaced as findings.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-[#F9F9F9] p-3">
                <p className="text-lg font-semibold tabular-nums">{recon.data?.runs.length ?? 0}</p>
                <p className="text-[11px] text-ink-600">runs on record</p>
              </div>
              <div className="rounded-xl bg-[#F9F9F9] p-3">
                <p className="text-lg font-semibold tabular-nums">{unresolved.length}</p>
                <p className="text-[11px] text-ink-600">open findings</p>
              </div>
            </div>
            <Link
              href="/admin/reconciliation"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              Open reconciliation <ArrowRight className="h-4 w-4 text-brand-500" aria-hidden />
            </Link>
          </AdminPanel>

          <AdminPanel title="Admin pay-in flow">
            <ol className="space-y-2 text-xs leading-relaxed text-ink-600">
              <li>1. Find a KYC-approved user with an active salary account.</li>
              <li>2. Review the user&apos;s active rules and eligibility.</li>
              <li>3. Enter the amount and confirm the provider credit.</li>
              <li>4. Inspect the split breakdown and remaining salary.</li>
            </ol>
            <div className="mt-4">
              <ButtonLink href="/admin/users" size="sm">
                Start with users
              </ButtonLink>
            </div>
          </AdminPanel>
        </div>
      </div>
    </div>
  );
}
