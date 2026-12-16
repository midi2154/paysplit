'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, Search, Users, WalletCards } from 'lucide-react';
import { useAdminUsers } from '@/lib/hooks';
import type { AdminUserRow, KycStatus } from '@paysplit/shared';
import {
  Badge,
  ButtonLink,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import {
  AdminMetric,
  AdminPageHeader,
  AdminPanel,
  AdminTable,
} from '@/components/admin-shell';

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

  const items = users.data?.items ?? [];
  const filtered = useMemo(() => items.filter((user) => matchesFilter(user, filter)), [items, filter]);
  const counts = useMemo(
    () => ({
      verified: items.filter((user) => user.kycStatus === 'approved').length,
      pending: items.filter((user) => pendingStatuses.includes(user.kycStatus)).length,
      eligible: items.filter((user) => user.eligibleForPayIn).length,
    }),
    [items],
  );

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Manage users' }]}
        title="Users"
        description="Search registered users, review verification status and open a profile to initiate a sandbox pay-in."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Users in view"
          value={items.length}
          hint={search ? `Matching “${search}”` : 'Current result set'}
          icon={<Users className="h-4 w-4" />}
        />
        <AdminMetric
          label="Verified users"
          value={counts.verified}
          hint="KYC approved"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <AdminMetric
          label="Pending verification"
          value={counts.pending}
          hint="In progress or pending review"
          icon={<Clock3 className="h-4 w-4" />}
        />
        <AdminMetric
          label="Eligible for pay-in"
          value={counts.eligible}
          hint="Active salary account"
          icon={<WalletCards className="h-4 w-4" />}
        />
      </div>

      {users.isLoading ? (
        <div className="mt-6 space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : users.isError ? (
        <div className="mt-6">
          <ErrorState onRetry={() => users.refetch()} />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No users found"
            description={search ? 'Try a different name or email.' : 'No customer accounts have been created yet.'}
          />
        </div>
      ) : (
        <AdminPanel
          className="mt-6"
          title="All users"
          description="Search by name or email. KYC filters apply to the current result set."
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                  aria-hidden
                />
                <Input
                  aria-label="Search users by name or email"
                  placeholder="Search name or email"
                  className="h-10 pl-9"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="user-status-filter" className="sr-only">
                  Filter by KYC status
                </label>
                <Select
                  id="user-status-filter"
                  className="h-10 py-0"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value as KycFilter)}
                >
                  <option value="all">All statuses</option>
                  <option value="verified">Verified</option>
                  <option value="pending">Pending verification</option>
                  <option value="attention">Needs attention</option>
                </Select>
              </div>
            </div>
          }
          bodyClassName="p-0"
        >
          {filtered.length === 0 ? (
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
            <AdminTable minWidth={900}>
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">KYC</th>
                  <th className="px-5 py-3 font-medium">Salary account</th>
                  <th className="px-5 py-3 font-medium">Pay-in</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id} className="border-t border-line hover:bg-mist-50/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink-950">{user.name}</p>
                      <p className="text-xs text-ink-600">{user.email}</p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone="neutral">Customer</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={user.kycStatus} />
                    </td>
                    <td className="px-5 py-3">
                      {user.salaryAccountStatus ? (
                        <StatusBadge status={user.salaryAccountStatus} />
                      ) : (
                        <span className="text-xs text-ink-600">Not provisioned</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={user.eligibleForPayIn ? 'success' : 'neutral'} dot>
                        {user.eligibleForPayIn ? 'Eligible' : 'Not eligible'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">
                      {new Date(user.createdAt).toLocaleDateString('en-GB')}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <ButtonLink href={`/admin/users/${user.id}`} size="sm" className="rounded-lg">
                        View
                      </ButtonLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-ink-600">
            <p>
              Showing {filtered.length} of {items.length} user{items.length === 1 ? '' : 's'}
              {search ? ` matching “${search}”` : ''}.
            </p>
            {users.data?.nextCursor ? <p>More users available — refine your search to narrow the list.</p> : null}
          </div>
        </AdminPanel>
      )}
    </div>
  );
}
