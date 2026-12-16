'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, Users } from 'lucide-react';
import { useAdminUsers } from '@/lib/hooks';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  StatusBadge,
} from '@/components/ui';

export default function AdminUsersPage() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);
  const users = useAdminUsers(search);

  return (
    <div>
      <PageHeader
        title="Users"
        description="Search registered users, verification status and pay-in eligibility."
      />
      <Card className="mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
          <Input
            aria-label="Search users by name or email"
            placeholder="Search name or email"
            className="pl-9"
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </div>
      </Card>

      {users.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : users.isError ? (
        <ErrorState onRetry={() => users.refetch()} />
      ) : users.data!.items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No users found"
          description={search ? 'Try a different name or email.' : 'No customer accounts have been created yet.'}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">KYC</th>
                  <th className="px-4 py-3 font-medium">Salary account</th>
                  <th className="px-4 py-3 font-medium">Pay-in eligible</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {users.data!.items.map((user) => (
                  <tr key={user.id} className="border-t border-ink-950/5 hover:bg-mist-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{user.name}</p>
                      <p className="text-xs text-ink-600">{user.email}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={user.kycStatus} /></td>
                    <td className="px-4 py-3">
                      {user.salaryAccountStatus ? (
                        <StatusBadge status={user.salaryAccountStatus} />
                      ) : (
                        <span className="text-xs text-ink-600">Not provisioned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={user.eligibleForPayIn ? 'success' : 'neutral'} dot>
                        {user.eligibleForPayIn ? 'Eligible' : 'Not eligible'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-600">
                      {new Date(user.createdAt).toLocaleDateString('en-GB')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/users/${user.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
