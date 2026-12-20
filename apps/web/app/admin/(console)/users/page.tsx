'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { Eye, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { queryKeys, useAdminOverview, useAdminUsers } from '@/lib/hooks';
import type { AdminUserRow, KycStatus } from '@paysplit/shared';
import { ButtonLink, EmptyState, ErrorState, Skeleton, cn } from '@/components/ui';
import { AdminMetric, AdminPageHeader, AdminTable } from '@/components/admin-shell';
import {
  AdminSearch,
  AdminSegmented,
  AdminTablePanel,
  AdminPagination,
  countryName,
  formatMoney,
  formatShortDateTime,
  ordinal,
} from '@/components/admin/admin-ui';

type KycFilter = 'all' | 'verified' | 'unverified' | 'pending' | 'attention';

const pendingStatuses: KycStatus[] = ['in_progress', 'pending_review'];
const attentionStatuses: KycStatus[] = ['action_required', 'rejected', 'reverification_required'];
const PAGE_SIZE = 10;

function matchesFilter(user: AdminUserRow, filter: KycFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'verified') return user.kycStatus === 'approved';
  if (filter === 'unverified') return user.kycStatus !== 'approved';
  if (filter === 'pending') return pendingStatuses.includes(user.kycStatus);
  return attentionStatuses.includes(user.kycStatus);
}

const th = 'whitespace-nowrap px-3.5 py-3.5 text-left text-[13px] font-normal leading-[19px] text-[#555653]';
const thSm = 'whitespace-nowrap px-3.5 py-3.5 text-left text-xs font-normal text-[#555653]';
const td = 'px-3.5 py-3.5 align-middle text-sm text-ink-950';

export default function AdminUsersPage() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<KycFilter>('all');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);
  useEffect(() => {
    setPage(1);
  }, [search, filter]);
  const users = useAdminUsers(search);
  const overview = useAdminOverview();

  const items = users.data?.items ?? [];
  const filtered = useMemo(() => items.filter((user) => matchesFilter(user, filter)), [items, filter]);
  const counts = useMemo(
    () => ({
      verified: items.filter((user) => user.kycStatus === 'approved').length,
      pending: items.filter((user) => pendingStatuses.includes(user.kycStatus)).length,
    }),
    [items],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const details = useQueries({
    queries: pageItems.map((user) => ({
      queryKey: queryKeys.adminUser(user.id),
      queryFn: () => api.admin.user(user.id),
      staleTime: 30_000,
    })),
  });

  const totalUsers = overview.data?.totalUsers ?? (users.data ? items.length : null);
  const verifiedUsers = overview.data?.verifiedUsers ?? (users.data ? counts.verified : null);
  const pendingUsers = overview.data?.unverifiedUsers ?? (users.data ? counts.pending : null);
  const verificationRate =
    overview.data && overview.data.totalUsers > 0
      ? Math.round((overview.data.verifiedUsers / overview.data.totalUsers) * 100)
      : totalUsers && verifiedUsers !== null
        ? Math.round((verifiedUsers / totalUsers) * 100)
        : null;

  // Keep the Figma All / Verified / Unverified set first; surface the extra
  // buckets only when one of them is the active filter.
  const filterOptions: Array<{ value: KycFilter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'verified', label: 'Verified' },
    { value: 'unverified', label: 'Unverified' },
  ];
  if (filter === 'pending') filterOptions.push({ value: 'pending', label: 'Pending' });
  if (filter === 'attention') filterOptions.push({ value: 'attention', label: 'Attention' });

  return (
    <div>
      <AdminPageHeader breadcrumb={[{ label: 'Manage Users' }]} title="Users" />

      <div className="grid gap-5 px-4 sm:grid-cols-2 lg:px-9 xl:grid-cols-3">
        <AdminMetric
          label="Total Users"
          value={totalUsers ?? '—'}
          hint="Enrolled Employees"
          onClick={() => setFilter('all')}
        />
        <AdminMetric
          label="Verified Users"
          value={verifiedUsers ?? '—'}
          hint={verificationRate !== null ? `${verificationRate}% verification rate` : 'KYC approved'}
          onClick={() => setFilter('verified')}
        />
        <AdminMetric
          label="Pending Verification"
          value={pendingUsers ?? '—'}
          hint="Pending compliance ID review"
          onClick={() => setFilter('pending')}
        />
      </div>

      <div className="mx-4 mt-5 lg:mx-5">
        <AdminTablePanel
          title="All Employee"
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <AdminSearch
                label="Search users by name or email"
                placeholder="Search"
                value={input}
                onChange={setInput}
                className="sm:w-[146px]"
              />
              <AdminSegmented
                label="Filter by KYC status"
                value={filter}
                onChange={setFilter}
                options={filterOptions}
              />
            </div>
          }
          footer={
            <>
              <span className="text-sm text-[#6B6B6B]">
                Showing {pageItems.length} of {filtered.length} user{filtered.length === 1 ? '' : 's'}
                {search ? ` matching “${search}”` : ''}.
                {users.data?.nextCursor ? ' Refine your search to narrow the list.' : ''}
              </span>
              <AdminPagination page={safePage} pageCount={pageCount} onChange={setPage} />
            </>
          }
        >
          {users.isLoading && !users.data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : users.isError ? (
            <div className="p-5">
              <ErrorState onRetry={() => users.refetch()} />
            </div>
          ) : items.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No users found"
                description={
                  search ? 'Try a different name or email.' : 'No customer accounts have been created yet.'
                }
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink-950">No users match this filter.</p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-2 text-sm font-medium text-brand-700 hover:underline"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <AdminTable minWidth={1180} caption="Registered users">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>Employee</th>
                  <th className={thSm}>Country</th>
                  <th className={thSm}>Date Joined</th>
                  <th className={th}>KYC Verification</th>
                  <th className={thSm}>Salary Account</th>
                  <th className={thSm}>Total Amount Paid</th>
                  <th className={thSm}>Pay date</th>
                  <th className={thSm}>Salary Amount</th>
                  <th className={cn(thSm, 'text-right')}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((user, index) => {
                  const detail = details[index]?.data;
                  const account = detail?.salaryAccount ?? null;
                  const payments = detail?.salaryPayments ?? [];
                  const confirmed = payments.filter((payment) => payment.status === 'confirmed');
                  const totalPaid = confirmed.reduce((sum, payment) => sum + BigInt(payment.amount), 0n);
                  const latest = confirmed[0];
                  // "Paid" when a confirmed salary landed in the current Lagos pay cycle.
                  const cycle = new Intl.DateTimeFormat('en-CA', {
                    year: 'numeric',
                    month: '2-digit',
                    timeZone: 'Africa/Lagos',
                  }).format(new Date());
                  const paidThisCycle = confirmed.some(
                    (payment) =>
                      new Intl.DateTimeFormat('en-CA', {
                        year: 'numeric',
                        month: '2-digit',
                        timeZone: 'Africa/Lagos',
                      }).format(new Date(payment.confirmedAt ?? payment.createdAt)) === cycle,
                  );
                  const salaryDay = detail?.profile.expectedSalaryDay ?? null;
                  return (
                    <tr key={user.id} className="border-b border-line last:border-0 hover:bg-[#FBFDFF]">
                      <td className={td}>
                        <p className="text-sm leading-[17px] text-ink-950">{user.name}</p>
                        <p className="mt-1.5 max-w-[220px] truncate text-xs leading-[15px] text-[#6B6B6B]">
                          {user.email}
                        </p>
                      </td>
                      <td className={cn(td, 'whitespace-nowrap', user.kycStatus === 'approved' && 'text-[#1E7A3A]')}>
                        {detail ? countryName(detail.profile.country) : '—'}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap', user.kycStatus === 'approved' && 'text-[#1E7A3A]')}>
                        {formatShortDateTime(user.createdAt)}
                      </td>
                      <td className={td}>
                        {user.kycStatus === 'approved' ? (
                          <div>
                            <p className="text-[#1E7A3A]">Verified</p>
                            <p className="mt-1 text-xs leading-[15px] text-[#6B6B6B]">KYC approved</p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-ink-950">Unverified</p>
                            <p className="mt-1 text-xs leading-[15px] text-[#6B6B6B]">
                              {user.kycStatus.replaceAll('_', ' ')}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className={td}>
                        {account ? (
                          <div>
                            <p className="whitespace-nowrap">
                              {account.bankName ?? 'Salary account'} / PaySplit
                            </p>
                            <p className="mt-1 whitespace-nowrap text-xs leading-[15px] text-[#6B6B6B]">
                              {account.accountNumberMasked ?? '••••••'} NGN
                            </p>
                          </div>
                        ) : (
                          <span className="text-sm text-[#6B6B6B]">
                            {user.salaryAccountStatus
                              ? user.salaryAccountStatus.replaceAll('_', ' ')
                              : 'Not provisioned'}
                          </span>
                        )}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap font-medium tabular-nums')}>
                        {detail ? (confirmed.length > 0 ? formatMoney(totalPaid) : '—') : '…'}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap', user.kycStatus === 'approved' && 'text-[#1E7A3A]')}>
                        {salaryDay ? ordinal(salaryDay) : '—'}
                      </td>
                      <td className={cn(td, 'whitespace-nowrap font-medium tabular-nums')}>
                        {latest ? formatMoney(latest.amount) : '—'}
                      </td>
                      <td className={td}>
                        <div className="flex items-center justify-end gap-2.5">
                          {paidThisCycle ? (
                            <span className="text-sm font-medium text-[#1E7A3A]">Paid</span>
                          ) : user.eligibleForPayIn ? (
                            <ButtonLink
                              href={`/admin/users/${user.id}?payin=1`}
                              size="sm"
                              className="h-8 rounded-lg px-3 text-xs"
                            >
                              Pay salary
                            </ButtonLink>
                          ) : null}
                          <Link
                            href={`/admin/users/${user.id}`}
                            aria-label={`View ${user.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#464646] hover:bg-ink-50 hover:text-ink-950"
                          >
                            <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </AdminTable>
          )}
        </AdminTablePanel>
      </div>
    </div>
  );
}
