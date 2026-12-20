'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Users } from 'lucide-react';
import { useAdminOverview, useAdminUsers } from '@/lib/hooks';
import type { AdminUserRow, KycStatus } from '@paysplit/shared';
import {
  Badge,
  ButtonLink,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusBadge,
  cn,
} from '@/components/ui';
import { AdminMetric, AdminPageHeader, AdminTable } from '@/components/admin-shell';
import {
  AdminSearch,
  AdminSegmented,
  AdminTablePanel,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatShortDate,
} from '@/components/admin/admin-ui';

type KycFilter = 'all' | 'verified' | 'pending' | 'attention';

const pendingStatuses: KycStatus[] = ['in_progress', 'pending_review'];
const attentionStatuses: KycStatus[] = ['action_required', 'rejected', 'reverification_required'];

function matchesFilter(user: AdminUserRow, filter: KycFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'verified') return user.kycStatus === 'approved';
  if (filter === 'pending') return pendingStatuses.includes(user.kycStatus);
  return attentionStatuses.includes(user.kycStatus);
}

export default function AdminUsersPage() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<KycFilter>('all');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);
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

  const totalUsers = overview.data?.totalUsers ?? (users.data ? items.length : null);
  const verifiedUsers = overview.data?.verifiedUsers ?? (users.data ? counts.verified : null);
  const pendingUsers = overview.data?.unverifiedUsers ?? (users.data ? counts.pending : null);
  const verificationRate =
    overview.data && overview.data.totalUsers > 0
      ? Math.round((overview.data.verifiedUsers / overview.data.totalUsers) * 100)
      : totalUsers && verifiedUsers !== null
        ? Math.round((verifiedUsers / totalUsers) * 100)
        : null;

  return (
    <div>
      <AdminPageHeader breadcrumb={[{ label: 'Manage Users' }]} title="Users" />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <AdminMetric
          label="Total Users"
          value={totalUsers ?? '—'}
          hint="Enrolled employees"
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

      <div className="mt-5">
        <AdminTablePanel
          title="All Users"
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <AdminSearch
                label="Search users by name or email"
                placeholder="Search"
                value={input}
                onChange={setInput}
                className="sm:w-[200px]"
              />
              <AdminSegmented
                label="Filter by KYC status"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'verified', label: 'Verified' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'attention', label: 'Attention' },
                ]}
              />
            </div>
          }
          footer={
            <>
              <span>
                Showing {filtered.length} of {items.length} user{items.length === 1 ? '' : 's'}
                {search ? ` matching “${search}”` : ''}.
              </span>
              {users.data?.nextCursor ? (
                <span>More users available — refine your search to narrow the list.</span>
              ) : null}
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
            <AdminTable minWidth={900} caption="Registered users">
              <thead>
                <tr>
                  <th className={adminThClass}>Employee</th>
                  <th className={adminThClass}>Date Joined</th>
                  <th className={adminThClass}>KYC Verification</th>
                  <th className={adminThClass}>Salary Account</th>
                  <th className={adminThClass}>Status</th>
                  <th className={cn(adminThClass, 'text-right')}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id} className={adminTrClass}>
                    <td className={adminTdClass}>
                      <p className="font-medium text-ink-950">{user.name}</p>
                      <p className="mt-1 text-xs text-ink-600">{user.email}</p>
                    </td>
                    <td className={cn(adminTdClass, 'whitespace-nowrap')}>
                      {formatShortDate(user.createdAt)}
                    </td>
                    <td className={adminTdClass}>
                      {user.kycStatus === 'approved' ? (
                        <div>
                          <p className="font-medium text-[#2f7a44]">Verified</p>
                          <p className="mt-0.5 text-xs text-ink-600">KYC approved</p>
                        </div>
                      ) : (
                        <StatusBadge status={user.kycStatus} />
                      )}
                    </td>
                    <td className={adminTdClass}>
                      {user.salaryAccountStatus ? (
                        <StatusBadge status={user.salaryAccountStatus} />
                      ) : (
                        <span className="text-xs text-ink-600">Not provisioned</span>
                      )}
                    </td>
                    <td className={adminTdClass}>
                      <Badge tone={user.eligibleForPayIn ? 'success' : 'neutral'} dot>
                        {user.eligibleForPayIn ? 'Active' : 'Not eligible'}
                      </Badge>
                    </td>
                    <td className={adminTdClass}>
                      <div className="flex items-center justify-end gap-2">
                        {user.eligibleForPayIn ? (
                          <ButtonLink
                            href={`/admin/users/${user.id}?payin=1`}
                            size="sm"
                            className="h-9 rounded-lg px-3 text-xs"
                          >
                            Pay salary
                          </ButtonLink>
                        ) : null}
                        <Link
                          href={`/admin/users/${user.id}`}
                          aria-label={`View ${user.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-700 hover:bg-ink-50 hover:text-ink-950"
                        >
                          <Eye className="h-[18px] w-[18px]" aria-hidden />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          )}
        </AdminTablePanel>
      </div>
    </div>
  );
}
