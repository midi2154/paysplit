'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Eye,
  Scale,
} from 'lucide-react';
import {
  useAdminOverview,
  useAdminPayIns,
  useAdminReconciliation,
  useAdminSalaryPayments,
  useAdminUsers,
  useMe,
} from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  ErrorState,
  PageSkeleton,
  Skeleton,
  StatusBadge,
  cn,
} from '@/components/ui';
import { AdminMetric, AdminPanel, AdminTable } from '@/components/admin-shell';
import {
  AdminPanelLink,
  AdminSearch,
  AdminTablePanel,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatDateTime,
  formatMoney,
  formatShortDate,
} from '@/components/admin/admin-ui';
import type { AdminUserRow, KycStatus } from '@paysplit/shared';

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

  const shownUsers = recentUsers.slice(0, 6);
  const shownSalary = recentSalary.slice(0, 6);

  return (
    <div>
      <header className="mb-5 px-4">
        <h1 className="font-display text-[34px] font-normal leading-[44px] tracking-[-0.01em] text-ink-950 sm:text-[38px]">
          {today
            ? `${today.greeting}, ${firstName ?? 'Admin'}!`
            : `Welcome${firstName ? `, ${firstName}` : ''}!`}
        </h1>
        <p className="mt-3 text-base leading-[19px] text-ink-600">
          {today ? (
            <>
              <span className="font-medium text-ink-950">{today.weekday},</span> {today.rest}
            </>
          ) : (
            '\u00A0'
          )}
        </p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Total Users"
          value={data.totalUsers}
          hint="Enrolled employees"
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
          hint={`across ${data.totalExecutions} split execution${data.totalExecutions === 1 ? '' : 's'}`}
          href="/admin/salary"
        />
      </div>

      {unresolved.length > 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {unresolved.length} unresolved reconciliation finding
                {unresolved.length === 1 ? '' : 's'}
              </p>
              <p className="mt-0.5 text-sm text-amber-900">
                Review provider-versus-ledger differences and stuck transfers.
              </p>
            </div>
          </div>
          <ButtonLink href="/admin/reconciliation" size="sm" variant="secondary">
            Review now
          </ButtonLink>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-ink-800">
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

      <section className="mt-5 rounded-[32px] border border-line bg-white p-4">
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
                <span>
                  Showing {shownUsers.length} of {recentUsers.length} user
                  {recentUsers.length === 1 ? '' : 's'}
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
              <AdminTable minWidth={560} caption="Recent users">
                <thead>
                  <tr>
                    <th className={adminThClass}>Employee</th>
                    <th className={adminThClass}>Joined</th>
                    <th className={adminThClass}>Verification</th>
                    <th className={adminThClass}>Status</th>
                    <th className={cn(adminThClass, 'text-right')}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shownUsers.map((user) => (
                    <tr key={user.id} className={adminTrClass}>
                      <td className={adminTdClass}>
                        <p className="font-medium text-ink-950">{user.name}</p>
                        <p className="mt-1 text-xs text-ink-600">{user.email}</p>
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap')}>
                        {formatShortDate(user.createdAt)}
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap')}>
                        {kycText(user.kycStatus)}
                      </td>
                      <td className={adminTdClass}>
                        <Badge tone={user.eligibleForPayIn ? 'success' : 'neutral'} dot>
                          {user.eligibleForPayIn ? 'Active' : 'Not eligible'}
                        </Badge>
                      </td>
                      <td className={cn(adminTdClass, 'text-right')}>
                        <Link
                          href={`/admin/users/${user.id}`}
                          aria-label={`View ${user.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-700 hover:bg-ink-50 hover:text-ink-950"
                        >
                          <Eye className="h-[18px] w-[18px]" aria-hidden />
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
                <span>
                  Showing {shownSalary.length} of {recentSalary.length} payment
                  {recentSalary.length === 1 ? '' : 's'}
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
              <AdminTable minWidth={600} caption="Recent salary payments">
                <thead>
                  <tr>
                    <th className={adminThClass}>Employee</th>
                    <th className={adminThClass}>Pay ID</th>
                    <th className={adminThClass}>Status</th>
                    <th className={adminThClass}>Amount</th>
                    <th className={cn(adminThClass, 'text-right')}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shownSalary.map((payment) => (
                    <tr key={payment.id} className={adminTrClass}>
                      <td className={adminTdClass}>
                        <div className="flex items-center gap-3">
                          <span
                            className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700"
                            aria-hidden
                          >
                            <Banknote className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink-950">{payment.userName}</p>
                            <p className="truncate text-xs text-ink-600">{payment.userEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className={cn(adminTdClass, 'whitespace-nowrap font-mono text-xs')}>
                        {payment.providerRef}
                      </td>
                      <td className={adminTdClass}>
                        <StatusBadge
                          status={payment.status === 'confirmed' ? 'success' : payment.status}
                        />
                      </td>
                      <td
                        className={cn(
                          adminTdClass,
                          'whitespace-nowrap font-medium text-brand-700',
                        )}
                      >
                        {formatMoney(payment.amount)}
                      </td>
                      <td className={cn(adminTdClass, 'text-right')}>
                        <Link
                          href={`/admin/users/${payment.userId}`}
                          aria-label={`View ${payment.userName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-700 hover:bg-ink-50 hover:text-ink-950"
                        >
                          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden />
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

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <AdminPanel
          title="Recent admin pay-in runs"
          description="Sandbox salary credits initiated from this console."
          action={
            <Link
              href="/admin/payins"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              View all <ArrowRight className="h-4 w-4" aria-hidden />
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
                <tr>
                  <th className={adminThClass}>User</th>
                  <th className={adminThClass}>Amount</th>
                  <th className={adminThClass}>Status</th>
                  <th className={adminThClass}>Date</th>
                </tr>
              </thead>
              <tbody>
                {payIns.data.slice(0, 5).map((run) => (
                  <tr key={run.salaryPaymentId} className={adminTrClass}>
                    <td className={adminTdClass}>
                      <p className="font-medium text-ink-950">{run.userName}</p>
                      <p className="font-mono text-[11px] text-ink-600">{run.providerRef}</p>
                    </td>
                    <td className={cn(adminTdClass, 'whitespace-nowrap font-semibold tabular-nums')}>
                      {formatMoney(run.amount)}
                    </td>
                    <td className={adminTdClass}>
                      <StatusBadge status={run.status === 'confirmed' ? 'success' : run.status} />
                    </td>
                    <td className={cn(adminTdClass, 'whitespace-nowrap text-xs text-ink-600')}>
                      {formatDateTime(run.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          ) : (
            <div className="p-5">
              <p className="rounded-xl bg-mist-100 p-4 text-sm text-ink-600">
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
              <div className="rounded-xl bg-mist-100 p-3">
                <p className="text-lg font-semibold tabular-nums">{recon.data?.runs.length ?? 0}</p>
                <p className="text-[11px] text-ink-600">runs on record</p>
              </div>
              <div className="rounded-xl bg-mist-100 p-3">
                <p className="text-lg font-semibold tabular-nums">{unresolved.length}</p>
                <p className="text-[11px] text-ink-600">open findings</p>
              </div>
            </div>
            <Link
              href="/admin/reconciliation"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              Open reconciliation <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </AdminPanel>

          <AdminPanel title="Admin pay-in flow">
            <ol className="space-y-2 text-xs leading-relaxed text-ink-600">
              <li>1. Find a KYC-approved user with an active salary account.</li>
              <li>2. Review their active rules and eligibility.</li>
              <li>3. Enter the amount and confirm the provider credit.</li>
              <li>4. Inspect the split breakdown and remaining salary.</li>
            </ol>
            <ButtonLink href="/admin/users" size="sm" className="mt-4">
              Start with users
            </ButtonLink>
          </AdminPanel>
        </div>
      </div>
    </div>
  );
}
