'use client';

import { useMemo, useState } from 'react';
import { Activity, BookOpenCheck, Download, Search, Users } from 'lucide-react';
import { useAdminAudit } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageSkeleton,
  Select,
} from '@/components/ui';
import {
  AdminMetric,
  AdminPageHeader,
  AdminPanel,
} from '@/components/admin-shell';

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export default function AdminAuditPage() {
  const audit = useAdminAudit();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('all');

  const rows = audit.data ?? [];
  const actions = useMemo(
    () => Array.from(new Set(rows.map((row) => row.action))).sort((a, b) => a.localeCompare(b)),
    [rows],
  );
  const actors = useMemo(
    () => new Set(rows.map((row) => row.actorId).filter(Boolean)).size,
    [rows],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (action !== 'all' && row.action !== action) return false;
      if (!needle) return true;
      return `${row.action} ${row.actorRole ?? ''} ${row.actorId ?? ''} ${row.entity} ${row.entityId ?? ''} ${row.ip ?? ''}`
        .toLowerCase()
        .includes(needle);
    });
  }, [rows, query, action]);

  const exportCsv = () => {
    const header = ['Time', 'Action', 'Actor role', 'Actor ID', 'Entity', 'Entity ID'];
    const body = filtered.map((row) => [
      new Date(row.createdAt).toISOString(),
      row.action,
      row.actorRole ?? 'system',
      row.actorId ?? '',
      row.entity,
      row.entityId ?? '',
    ]);
    const csv = [header, ...body].map((cols) => cols.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paysplit-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast({
      kind: 'success',
      title: 'Audit log exported',
      description: `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'} written to CSV.`,
    });
  };

  if (audit.isLoading) return <PageSkeleton />;
  if (audit.isError) return <ErrorState onRetry={() => audit.refetch()} />;

  return (
    <div>
      <AdminPageHeader
        breadcrumb={[{ label: 'Audit log' }]}
        title="Audit log"
        description="Who did what and when: logins, verification, rule changes, disbursements and administrative actions."
        actions={
          <Button
            variant="secondary"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            icon={<Download className="h-4 w-4" aria-hidden />}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminMetric
          label="Audit entries"
          value={rows.length}
          hint="Most recent 150 events"
          icon={<BookOpenCheck className="h-4 w-4" />}
        />
        <AdminMetric
          label="Distinct actions"
          value={actions.length}
          hint="Event types observed"
          icon={<Activity className="h-4 w-4" />}
        />
        <AdminMetric
          label="Actors"
          value={actors}
          hint="Distinct user IDs"
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<BookOpenCheck className="h-6 w-6" />}
            title="No audit entries yet"
            description="Sensitive actions will be recorded here as they happen."
          />
        </div>
      ) : (
        <AdminPanel
          className="mt-6"
          title="Recorded events"
          description="Search by action, actor, entity or IP. Meta is shown on demand and never exported."
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                  aria-hidden
                />
                <Input
                  aria-label="Search audit log"
                  placeholder="Search events"
                  className="h-10 pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="audit-action-filter" className="sr-only">
                  Filter by action
                </label>
                <Select
                  id="audit-action-filter"
                  className="h-10 py-0"
                  value={action}
                  onChange={(event) => setAction(event.target.value)}
                >
                  <option value="all">All actions</option>
                  {actions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          }
          bodyClassName="p-0"
        >
          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink-950">No audit entries match this filter.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setAction('all');
                }}
                className="mt-2 text-sm font-medium text-brand-700 hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-auto scrollbar-thin">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-mist-50 text-[11px] uppercase tracking-wide text-ink-600">
                  <tr>
                    <th className="px-5 py-3 font-medium">Time</th>
                    <th className="px-5 py-3 font-medium">Action</th>
                    <th className="px-5 py-3 font-medium">Actor</th>
                    <th className="px-5 py-3 font-medium">Entity</th>
                    <th className="px-5 py-3 font-medium">IP</th>
                    <th className="px-5 py-3 font-medium">Meta</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id} className="border-t border-line align-top hover:bg-mist-50/60">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">
                        {new Date(row.createdAt).toLocaleString('en-GB')}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-md bg-mist-100 px-2 py-0.5 font-mono text-[11px] text-ink-800">
                          {row.action}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <p className="font-medium text-ink-950">{row.actorRole ?? 'system'}</p>
                        <p className="font-mono text-[10px] text-ink-600">{row.actorId ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <p className="text-ink-950">{row.entity}</p>
                        <p className="font-mono text-[10px] text-ink-600">{row.entityId ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-ink-600">{row.ip ?? '—'}</td>
                      <td className="px-5 py-3">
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
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-ink-600">
            <p>
              Showing {filtered.length} of {rows.length} event{rows.length === 1 ? '' : 's'}.
            </p>
            <p>Meta and IP are never included in CSV exports.</p>
          </div>
        </AdminPanel>
      )}
    </div>
  );
}
