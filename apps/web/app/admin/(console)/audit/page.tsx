'use client';

import { useMemo, useState } from 'react';
import { BookOpenCheck, Download } from 'lucide-react';
import { useAdminAudit } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { Button, EmptyState, ErrorState, PageSkeleton, Select, cn } from '@/components/ui';
import { AdminMetric, AdminPageHeader } from '@/components/admin-shell';
import {
  AdminSearch,
  AdminTablePanel,
  adminTdClass,
  adminThClass,
  adminTrClass,
  formatShortDateTime,
} from '@/components/admin/admin-ui';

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

      <div className="grid gap-5 px-4 sm:grid-cols-3 lg:px-9">
        <AdminMetric label="Audit entries" value={rows.length} hint="Most recent 150 events" />
        <AdminMetric
          label="Distinct actions"
          value={actions.length}
          hint="Event types observed"
        />
        <AdminMetric label="Actors" value={actors} hint="Distinct user IDs" />
      </div>

      {rows.length === 0 ? (
        <div className="mx-4 mt-5 lg:mx-5">
          <EmptyState
            icon={<BookOpenCheck className="h-6 w-6" />}
            title="No audit entries yet"
            description="Sensitive actions will be recorded here as they happen."
          />
        </div>
      ) : (
        <div className="mx-4 mt-5 lg:mx-5">
          <AdminTablePanel
            title="Recorded events"
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <AdminSearch
                  label="Search audit log"
                  placeholder="Search"
                  value={query}
                  onChange={setQuery}
                  className="sm:w-[200px]"
                />
                <div>
                  <label htmlFor="audit-action-filter" className="sr-only">
                    Filter by action
                  </label>
                  <Select
                    id="audit-action-filter"
                    className="!h-10 !rounded-xl !py-0 text-sm"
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
            footer={
              <>
                <span>
                  Showing {filtered.length} of {rows.length} event{rows.length === 1 ? '' : 's'}.
                </span>
                <span>Meta and IP are never included in CSV exports.</span>
              </>
            }
          >
            {filtered.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-ink-950">
                  No audit entries match this filter.
                </p>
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
                  <caption className="sr-only">Audit log events</caption>
                  <thead className="sticky top-0 z-10 bg-white">
                    <tr>
                      <th className={adminThClass}>Time</th>
                      <th className={adminThClass}>Action</th>
                      <th className={adminThClass}>Actor</th>
                      <th className={adminThClass}>Entity</th>
                      <th className={adminThClass}>IP</th>
                      <th className={adminThClass}>Meta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.id} className={cn(adminTrClass, 'align-top')}>
                        <td className={cn(adminTdClass, 'whitespace-nowrap text-sm')}>
                          {formatShortDateTime(row.createdAt)}
                        </td>
                        <td className={adminTdClass}>
                          <span className="rounded-md bg-[#F9F9F9] px-2 py-0.5 font-mono text-xs text-ink-950">
                            {row.action}
                          </span>
                        </td>
                        <td className={cn(adminTdClass, 'text-sm')}>
                          <p className="text-ink-950">{row.actorRole ?? 'system'}</p>
                          <p className="font-mono text-[11px] text-[#6B6B6B]">{row.actorId ?? '—'}</p>
                        </td>
                        <td className={cn(adminTdClass, 'text-sm')}>
                          <p className="text-ink-950">{row.entity}</p>
                          <p className="font-mono text-[11px] text-[#6B6B6B]">
                            {row.entityId ?? '—'}
                          </p>
                        </td>
                        <td className={cn(adminTdClass, 'font-mono text-xs text-[#555653]')}>
                          {row.ip ?? '—'}
                        </td>
                        <td className={adminTdClass}>
                          {row.meta ? (
                            <details>
                              <summary className="cursor-pointer text-xs font-medium text-[#555653]">
                                View
                              </summary>
                              <pre className="mt-1 max-w-xs overflow-auto rounded-lg bg-[#F9F9F9] p-2 text-[11px]">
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
          </AdminTablePanel>
        </div>
      )}
    </div>
  );
}
