'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/lib/utils';
import { api } from '@/services/api';
import type { AuditLogDto, PaginationMeta } from '@/types/api';

export default function AdminAuditLogsPage() {
  const { can } = useAuth();
  const canRead = can('audit:read');

  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [entities, setEntities] = useState<string[]>([]);
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAuditLogs({ page, limit: 25, entity: entity || undefined });
      setLogs(res.data);
      if (res.meta) {
        setMeta({ page: res.meta.page, limit: res.meta.limit, total: res.meta.total, totalPages: res.meta.totalPages });
        if (res.meta.entities) setEntities(res.meta.entities);
      }
    } catch {
      setError('Could not load audit history.');
    } finally {
      setLoading(false);
    }
  }, [canRead, page, entity]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) {
    return (
      <Alert tone="neutral" title="Restricted section">
        Audit history is available only to pharmacy owners and administrators.
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Accountability</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Audit History</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Append-only log of sign-ins, profile changes, licence and pharmacist updates, stock edits and imports. Historical records cannot be altered or deleted.
          </p>
        </div>

        <div className="w-48">
          <Select
            aria-label="Filter by entity"
            value={entity}
            onChange={(e) => {
              setEntity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All record types</option>
            {entities.map((ent) => (
              <option key={ent} value={ent}>{ent}</option>
            ))}
          </Select>
        </div>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading audit records…</p>
      ) : logs.length === 0 ? (
        <EmptyState title="No audit records match this filter" description="Administrative activity will be logged here automatically." />
      ) : (
        <>
          <div className="overflow-x-auto rounded border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle/60 text-xs uppercase tracking-[0.06em] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Administrator</th>
                  <th className="px-4 py-3 font-medium">Entity</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-ink">{log.userName || 'System'}</p>
                      <p className="text-[11px] text-ink-muted">{log.userEmail}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{log.entity}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-ink">
                      <p>{log.summary}</p>
                      {log.changes?.length ? (
                        <p className="mt-0.5 text-[11px] text-ink-muted">Fields: {log.changes.join(', ')}</p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-ink-muted">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} entries)
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
