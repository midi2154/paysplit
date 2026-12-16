'use client';

import { BookOpenCheck } from 'lucide-react';
import { useAdminAudit } from '@/lib/hooks';
import { Card, EmptyState, ErrorState, PageHeader, PageSkeleton } from '@/components/ui';

export default function AdminAuditPage() {
  const audit = useAdminAudit();
  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Who did what and when: logins, verification, rule changes, disbursements and administrative actions."
      />
      {audit.isLoading ? (
        <PageSkeleton />
      ) : audit.isError ? (
        <ErrorState onRetry={() => audit.refetch()} />
      ) : audit.data!.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-6 w-6" />}
          title="No audit entries yet"
          description="Sensitive actions will be recorded here as they happen."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="max-h-[70vh] overflow-auto scrollbar-thin">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="sticky top-0 bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Entity</th>
                  <th className="px-4 py-3 font-medium">IP</th>
                  <th className="px-4 py-3 font-medium">Meta</th>
                </tr>
              </thead>
              <tbody>
                {audit.data!.map((row) => (
                  <tr key={row.id} className="border-t border-ink-950/5 align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-600">
                      {new Date(row.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-mist-100 px-2 py-0.5 font-mono text-[11px] text-ink-800">
                        {row.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{row.actorRole ?? 'system'}</p>
                      <p className="font-mono text-[10px] text-ink-600">{row.actorId ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p>{row.entity}</p>
                      <p className="font-mono text-[10px] text-ink-600">{row.entityId ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-600">{row.ip ?? '—'}</td>
                    <td className="px-4 py-3">
                      {row.meta ? (
                        <details>
                          <summary className="cursor-pointer text-[11px] font-medium text-ink-600">View</summary>
                          <pre className="mt-1 max-w-xs overflow-auto rounded-lg bg-mist-50 p-2 text-[10px]">
                            {JSON.stringify(row.meta, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span className="text-xs text-ink-600">—</span>
                      )}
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
