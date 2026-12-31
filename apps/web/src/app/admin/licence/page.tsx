'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Plus, Trash2, Upload } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/input';
import { VerificationBadge } from '@/components/ui/status-badges';
import { useAuth } from '@/hooks/useAuth';
import { formatBytes, formatDate, formatInputDate } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { AdminLicence, MediaAssetDto } from '@/types/api';

interface LicenceFormState {
  licenceType: string;
  licenceNumber: string;
  licenceHolderName: string;
  premisesAddress: string;
  issueDate: string;
  expiryDate: string;
  licensingAuthority: string;
  internalNotes: string;
  document: MediaAssetDto | null;
}

const EMPTY_FORM: LicenceFormState = {
  licenceType: 'Form 20 (Retail Sale — Non-Schedule C/C1)',
  licenceNumber: '',
  licenceHolderName: '',
  premisesAddress: '',
  issueDate: '',
  expiryDate: '',
  licensingAuthority: '',
  internalNotes: '',
  document: null,
};

export default function AdminLicencePage() {
  const { can } = useAuth();
  const canEdit = can('licence:write');
  const canVerify = can('verification:manage');

  const [licences, setLicences] = useState<AdminLicence[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<LicenceFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<MediaAssetDto | null>(null);

  const load = useCallback(async () => {
    try {
      setLicences(await api.listAdminLicences());
    } catch {
      setFeedback({ tone: 'danger', message: 'Could not load drug licence records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(l: AdminLicence) {
    setEditingId(l.id);
    setForm({
      licenceType: l.licenceType,
      licenceNumber: l.licenceNumber,
      licenceHolderName: l.licenceHolderName,
      premisesAddress: l.premisesAddress,
      issueDate: formatInputDate(l.issueDate),
      expiryDate: formatInputDate(l.expiryDate),
      licensingAuthority: l.licensingAuthority,
      internalNotes: l.internalNotes,
      document: l.document,
    });
    setModalOpen(true);
  }

  async function handleDocUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const asset = await api.uploadMedia(file, 'licence_document');
      setForm((f) => ({ ...f, document: asset }));
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Document upload failed.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const payload = {
      licenceType: form.licenceType,
      licenceNumber: form.licenceNumber,
      licenceHolderName: form.licenceHolderName,
      premisesAddress: form.premisesAddress,
      issueDate: form.issueDate || null,
      expiryDate: form.expiryDate || null,
      licensingAuthority: form.licensingAuthority,
      internalNotes: form.internalNotes,
      document: form.document ? form.document.id : null,
    };
    try {
      if (editingId) {
        await api.updateLicence(editingId, payload);
        setFeedback({ tone: 'ok', message: 'Drug licence updated.' });
      } else {
        await api.createLicence(payload);
        setFeedback({
          tone: 'ok',
          message: 'Drug licence saved. Verify against the original document before publishing.',
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not save licence.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(id: string, action: 'submit' | 'verify' | 'reject' | 'reset') {
    setFeedback(null);
    try {
      await api.verifyLicence(id, { action });
      await load();
      setFeedback({ tone: 'ok', message: 'Verification status updated.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Action failed.' });
    }
  }

  async function handlePublish(id: string, next: boolean) {
    setFeedback(null);
    try {
      await api.publishLicence(id, next);
      await load();
      setFeedback({ tone: 'ok', message: next ? 'Licence published to the public website.' : 'Licence unpublished.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not update publication.' });
    }
  }

  async function handleDelete(l: AdminLicence) {
    if (!window.confirm(`Delete licence ${l.licenceNumber}? This cannot be undone.`)) return;
    try {
      await api.deleteLicence(l.id);
      await load();
      setFeedback({ tone: 'ok', message: `Deleted licence ${l.licenceNumber}.` });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not delete licence.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Licensing</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Drug Licences</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Uploading a document does not verify a licence. Verify details against the original licence before publishing. Supporting scans and internal notes remain private.
          </p>
        </div>
        {canEdit ? (
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add licence
          </Button>
        ) : null}
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading licences…</p>
      ) : licences.length === 0 ? (
        <EmptyState
          title="No drug licences recorded yet"
          description="Add your Form 20 / Form 21 or applicable drug licences, attach the supporting scan, verify it and publish."
          action={canEdit ? <Button onClick={openNew}>Add first licence</Button> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {licences.map((l) => (
            <Card key={l.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono text-base font-semibold text-ink">{l.licenceNumber}</h2>
                      <VerificationBadge status={l.verificationStatus} />
                      <Badge tone={l.isPublished ? 'ok' : 'neutral'}>{l.isPublished ? 'Published' : 'Unpublished'}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-secondary">{l.licenceType}</p>
                  </div>
                  {canEdit ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(l)}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void handleDelete(l)} aria-label={`Delete ${l.licenceNumber}`}>
                        <Trash2 className="h-4 w-4 text-status-danger" />
                      </Button>
                    </div>
                  ) : null}
                </div>

                <dl className="grid gap-4 border-y border-line py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-xs text-ink-muted">Licence Holder</dt>
                    <dd className="mt-0.5 text-ink">{l.licenceHolderName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Licensing Authority</dt>
                    <dd className="mt-0.5 text-ink">{l.licensingAuthority || 'Not recorded'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Issue Date</dt>
                    <dd className="mt-0.5 text-ink">{formatDate(l.issueDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Expiry Date</dt>
                    <dd className="mt-0.5 text-ink">{formatDate(l.expiryDate)}</dd>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <dt className="text-xs text-ink-muted">Premises Address</dt>
                    <dd className="mt-0.5 text-ink">{l.premisesAddress}</dd>
                  </div>
                </dl>

                {/* Supporting document (private) */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-canvas p-3 text-xs">
                  <div>
                    <p className="font-medium text-ink">Supporting Document (private — never shown publicly)</p>
                    <p className="text-ink-muted">
                      {l.document ? `${l.document.originalName} · ${formatBytes(l.document.size)}` : 'No document attached'}
                    </p>
                  </div>
                  {l.document ? (
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setPreviewDoc(l.document)}>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button asChild variant="secondary" size="sm">
                        <a href={`${l.document.url}?download=1`}>
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download
                        </a>
                      </Button>
                    </div>
                  ) : null}
                </div>

                {l.internalNotes ? (
                  <p className="text-xs text-ink-muted">
                    <span className="font-medium text-ink-secondary">Private note:</span> {l.internalNotes}
                  </p>
                ) : null}

                {/* Verification & Publication controls */}
                {canEdit ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {l.verificationStatus === 'document_uploaded' ? (
                        <Button variant="secondary" size="sm" onClick={() => void handleVerify(l.id, 'submit')}>
                          Submit for verification
                        </Button>
                      ) : null}
                      {canVerify && (l.verificationStatus === 'document_uploaded' || l.verificationStatus === 'pending_verification') ? (
                        <>
                          <Button size="sm" onClick={() => void handleVerify(l.id, 'verify')}>
                            Mark verified against original
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => void handleVerify(l.id, 'reject')}>
                            Mark correction needed
                          </Button>
                        </>
                      ) : null}
                      {l.verificationStatus === 'verified' ? (
                        <Button variant="ghost" size="sm" onClick={() => void handleVerify(l.id, 'reset')}>
                          Reset verification
                        </Button>
                      ) : null}
                    </div>

                    <Button
                      variant={l.isPublished ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={!l.isPublished && l.verificationStatus !== 'verified'}
                      title={l.verificationStatus !== 'verified' ? 'Verify against original document first' : undefined}
                      onClick={() => void handlePublish(l.id, !l.isPublished)}
                    >
                      {l.isPublished ? 'Unpublish from website' : 'Publish to website'}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={editingId ? 'Edit drug licence' : 'Add drug licence'}
          description="Saving changes to core details resets verification so details can be re-checked against the original licence."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <Field id="licenceType" label="Licence type" required>
              <Input
                id="licenceType"
                value={form.licenceType}
                onChange={(e) => setForm({ ...form, licenceType: e.target.value })}
                placeholder="e.g. Form 20 (Retail Sale)"
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="licenceNumber" label="Licence number" required>
                <Input
                  id="licenceNumber"
                  value={form.licenceNumber}
                  onChange={(e) => setForm({ ...form, licenceNumber: e.target.value })}
                  required
                />
              </Field>
              <Field id="licenceHolderName" label="Licence-holder name" required>
                <Input
                  id="licenceHolderName"
                  value={form.licenceHolderName}
                  onChange={(e) => setForm({ ...form, licenceHolderName: e.target.value })}
                  required
                />
              </Field>
            </div>
            <Field id="premisesAddress" label="Premises address" required>
              <Textarea
                id="premisesAddress"
                rows={2}
                value={form.premisesAddress}
                onChange={(e) => setForm({ ...form, premisesAddress: e.target.value })}
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="issueDate" label="Issue date">
                <Input
                  id="issueDate"
                  type="date"
                  value={form.issueDate}
                  onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                />
              </Field>
              <Field id="expiryDate" label="Expiry date (if applicable)">
                <Input
                  id="expiryDate"
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                />
              </Field>
            </div>
            <Field id="licensingAuthority" label="Licensing authority">
              <Input
                id="licensingAuthority"
                value={form.licensingAuthority}
                onChange={(e) => setForm({ ...form, licensingAuthority: e.target.value })}
                placeholder="e.g. Assistant Commissioner (Drugs), Lucknow Division"
              />
            </Field>

            <div className="rounded border border-line bg-canvas p-3">
              <p className="text-xs font-medium text-ink">Supporting licence document (PDF / Image, max 5 MB)</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {form.document ? `Attached: ${form.document.originalName}` : 'No document attached yet.'}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploading ? 'Uploading…' : form.document ? 'Replace document' : 'Upload document'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleDocUpload(e.target.files?.[0])}
                  />
                </label>
                {form.document ? (
                  <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, document: null })}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>

            <Field id="internalNotes" label="Internal notes (private)">
              <Textarea
                id="internalNotes"
                rows={2}
                value={form.internalNotes}
                onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || uploading}>
                {saving ? 'Saving…' : 'Save licence'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Document Preview Dialog */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent title={previewDoc?.originalName ?? 'Document preview'} className="max-w-3xl">
          {previewDoc ? (
            <div className="space-y-4">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img src={previewDoc.url} alt={previewDoc.originalName} className="max-h-[65vh] w-full rounded border border-line object-contain" />
              ) : (
                <iframe
                  title={previewDoc.originalName}
                  src={previewDoc.url}
                  className="h-[65vh] w-full rounded border border-line"
                />
              )}
              <div className="flex justify-end">
                <Button asChild variant="secondary" size="sm">
                  <a href={`${previewDoc.url}?download=1`}>Download original file</a>
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
