'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { ComplianceStatusBadge, RequirementBadge } from '@/components/ui/status-badges';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, formatDateTime } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { ComplianceItemDto, ComplianceReport } from '@/types/api';

const SOURCE_LABELS: Record<ComplianceItemDto['sourceVerification'], string> = {
  official_source_verified: 'Verified against official source',
  secondary_source_only: 'Reported by secondary source only (awaiting legal verification)',
  not_verified: 'Not verified',
  not_applicable: 'Good practice / not a legal order',
};

export default function AdminCompliancePage() {
  const { can } = useAuth();
  const canEdit = can('compliance:write');
  const canConfigure = can('compliance:configure');

  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<ComplianceItemDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit dialog state
  const [manualStatus, setManualStatus] = useState<ComplianceItemDto['manualStatus']>('not_set');
  const [adminNote, setAdminNote] = useState('');
  const [requirementLevel, setRequirementLevel] = useState<ComplianceItemDto['requirementLevel']>('pending_verification');
  const [sourceVerification, setSourceVerification] = useState<ComplianceItemDto['sourceVerification']>('secondary_source_only');
  const [orderNumber, setOrderNumber] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceNotes, setSourceNotes] = useState('');

  const load = useCallback(async () => {
    try {
      setReport(await api.getCompliance());
    } catch {
      setFeedback({ tone: 'danger', message: 'Could not load compliance checklist.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openEdit(item: ComplianceItemDto) {
    setEditing(item);
    setManualStatus(item.manualStatus);
    setAdminNote(item.adminNote);
    setRequirementLevel(item.requirementLevel);
    setSourceVerification(item.sourceVerification);
    setOrderNumber(item.legalReference?.orderNumber ?? '');
    setPublicationDate(item.legalReference?.publicationDate ?? '');
    setEffectiveDate(item.legalReference?.effectiveDate ?? '');
    setSourceUrl(item.legalReference?.url ?? '');
    setSourceNotes(item.legalReference?.notes ?? '');
  }

  async function quickMarkReviewed(item: ComplianceItemDto) {
    setFeedback(null);
    try {
      await api.updateComplianceItem(item.id, { manualStatus: 'complete', markReviewed: true });
      await load();
      setFeedback({ tone: 'ok', message: `Marked "${item.title}" as reviewed.` });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Update failed.' });
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        adminNote,
        ...(!editing.automatic ? { manualStatus, markReviewed: manualStatus === 'complete' } : {}),
      };
      if (canConfigure) {
        payload.requirementLevel = requirementLevel;
        payload.sourceVerification = sourceVerification;
        payload.legalReference = {
          orderNumber,
          publicationDate,
          effectiveDate,
          url: sourceUrl,
          notes: sourceNotes,
        };
      }
      await api.updateComplianceItem(editing.id, payload);
      setEditing(null);
      await load();
      setFeedback({ tone: 'ok', message: 'Compliance item updated.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not update compliance item.' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-ink-muted">Loading compliance checklist…</p>;
  if (!report) return <Alert tone="danger">Compliance report unavailable.</Alert>;

  const groups = Array.from(new Set(report.items.map((i) => i.group)));

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Regulatory Readiness</p>
        <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Compliance Checklist</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Track disclosure readiness, inventory review reminders and legal verification status. DawaiDesk is not government-approved or legally certified.
        </p>
      </div>

      <Alert tone="warn" title="Legal verification notice">
        Items marked <strong>Pending legal verification</strong> reference directions (including reported UP FSDA public-website and QR directions) that could only be checked via secondary sources. Obtain and verify the original signed government order before treating them as legally final.
      </Alert>

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Checklist Complete</p>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {report.summary.complete} / {report.summary.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Missing / Action Needed</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{report.summary.incomplete}</p>
            <p className="text-xs text-ink-muted">{report.summary.needsReview} awaiting manual review</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Last Inventory Update</p>
            <p className="mt-1 text-sm font-semibold text-ink">{formatDateTime(report.inventory.lastUpdatedAt)}</p>
            <p className="text-xs text-ink-muted">Cadence: every {report.inventory.reviewIntervalDays} days</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-[0.08em] text-ink-muted">Next Stock Review</p>
            <p className="mt-1 text-sm font-semibold text-ink">{formatDate(report.inventory.nextReviewAt)}</p>
            <Link href="/admin/inventory" className="text-xs font-medium text-ink underline-offset-4 hover:underline">
              Update inventory
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Grouped Checklist */}
      <div className="space-y-6">
        {groups.map((group) => {
          const items = report.items.filter((i) => i.group === group);
          return (
            <section key={group} className="space-y-3">
              <h2 className="eyebrow">{group}</h2>
              <div className="divide-y divide-line overflow-hidden rounded border border-line bg-surface">
                {items.map((item) => {
                  const isOpen = Boolean(expanded[item.id]);
                  return (
                    <div key={item.id} className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                            <ComplianceStatusBadge status={item.status} />
                            <RequirementBadge level={item.requirementLevel} />
                            {item.automatic ? <Badge tone="neutral">Auto-checked</Badge> : <Badge tone="neutral">Manual check</Badge>}
                          </div>
                          <p className="text-xs leading-relaxed text-ink-secondary">{item.description}</p>

                          {item.missing.length > 0 ? (
                            <div className="pt-1 text-xs text-status-danger">
                              <span className="font-medium">Missing:</span> {item.missing.join('; ')}
                            </div>
                          ) : null}

                          {item.adminNote ? (
                            <p className="text-xs text-ink-muted">
                              <span className="font-medium text-ink-secondary">Note:</span> {item.adminNote}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.status !== 'complete' && item.status !== 'not_applicable' && item.automatic ? (
                            <Button asChild variant="secondary" size="sm">
                              <Link href={item.actionPath}>
                                Resolve <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          ) : null}
                          {!item.automatic && canEdit && item.status !== 'not_applicable' ? (
                            <Button variant="secondary" size="sm" onClick={() => void quickMarkReviewed(item)}>
                              Mark complete
                            </Button>
                          ) : null}
                          {canEdit ? (
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                              Details
                            </Button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setExpanded((e) => ({ ...e, [item.id]: !isOpen }))}
                            aria-expanded={isOpen}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-ink-muted hover:bg-subtle hover:text-ink"
                          >
                            Source {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>

                      {isOpen ? (
                        <div className="mt-4 rounded border border-line bg-canvas p-4 text-xs leading-relaxed text-ink-secondary">
                          <dl className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <dt className="text-ink-muted">Source Title</dt>
                              <dd className="font-medium text-ink">{item.legalReference?.sourceTitle || '—'}</dd>
                            </div>
                            <div>
                              <dt className="text-ink-muted">Authority</dt>
                              <dd className="text-ink">{item.legalReference?.authority || '—'}</dd>
                            </div>
                            <div>
                              <dt className="text-ink-muted">Order / Reference Number</dt>
                              <dd className="text-ink">{item.legalReference?.orderNumber || 'Not verified'}</dd>
                            </div>
                            <div>
                              <dt className="text-ink-muted">Source Verification Status</dt>
                              <dd className="font-medium text-ink">{SOURCE_LABELS[item.sourceVerification]}</dd>
                            </div>
                            <div>
                              <dt className="text-ink-muted">Publication / Effective Date</dt>
                              <dd className="text-ink">
                                {item.legalReference?.publicationDate || 'Not verified'} / {item.legalReference?.effectiveDate || 'Not verified'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-ink-muted">Applicability</dt>
                              <dd className="text-ink">{item.legalReference?.applicability || '—'}</dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="text-ink-muted">Requirement Summary</dt>
                              <dd className="text-ink">{item.legalReference?.requirementText || '—'}</dd>
                            </div>
                            {item.legalReference?.notes ? (
                              <div className="sm:col-span-2">
                                <dt className="text-ink-muted">Verification Notes</dt>
                                <dd className="text-ink-secondary">{item.legalReference.notes}</dd>
                              </div>
                            ) : null}
                          </dl>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Edit Compliance Item Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={editing?.title ?? 'Compliance item'} description="Record review status, notes, or verified legal references.">
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              {!editing.automatic ? (
                <Field id="comp-status" label="Manual status">
                  <Select
                    id="comp-status"
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value as ComplianceItemDto['manualStatus'])}
                  >
                    <option value="not_set">Needs review</option>
                    <option value="complete">Complete</option>
                    <option value="action_required">Action required</option>
                    <option value="not_applicable">Not applicable</option>
                  </Select>
                </Field>
              ) : null}

              <Field id="comp-note" label="Internal compliance note">
                <Textarea id="comp-note" rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
              </Field>

              {canConfigure ? (
                <div className="space-y-3 border-t border-line pt-4">
                  <p className="text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                    Owner Legal Reference Configuration
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="comp-level" label="Requirement classification">
                      <Select
                        id="comp-level"
                        value={requirementLevel}
                        onChange={(e) => setRequirementLevel(e.target.value as ComplianceItemDto['requirementLevel'])}
                      >
                        <option value="pending_verification">Pending legal verification</option>
                        <option value="legally_required">Legally required</option>
                        <option value="conditionally_required">Conditionally required</option>
                        <option value="recommended">Recommended</option>
                      </Select>
                    </Field>
                    <Field id="comp-src-ver" label="Source verification">
                      <Select
                        id="comp-src-ver"
                        value={sourceVerification}
                        onChange={(e) => setSourceVerification(e.target.value as ComplianceItemDto['sourceVerification'])}
                      >
                        <option value="official_source_verified">Official source verified</option>
                        <option value="secondary_source_only">Secondary source only</option>
                        <option value="not_verified">Not verified</option>
                        <option value="not_applicable">Not applicable</option>
                      </Select>
                    </Field>
                    <Field id="comp-order" label="Order / Gazette number">
                      <Input id="comp-order" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} />
                    </Field>
                    <Field id="comp-pub" label="Publication date">
                      <Input id="comp-pub" value={publicationDate} onChange={(e) => setPublicationDate(e.target.value)} />
                    </Field>
                    <Field id="comp-eff" label="Effective date">
                      <Input id="comp-eff" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
                    </Field>
                    <Field id="comp-url" label="Official source URL">
                      <Input id="comp-url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
                    </Field>
                  </div>
                  <Field id="comp-src-notes" label="Source verification notes">
                    <Textarea id="comp-src-notes" rows={2} value={sourceNotes} onChange={(e) => setSourceNotes(e.target.value)} />
                  </Field>
                </div>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
