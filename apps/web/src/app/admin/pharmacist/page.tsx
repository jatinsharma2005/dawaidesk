'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Plus, Trash2, Upload } from 'lucide-react';
import { Alert, EmptyState } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { VerificationBadge } from '@/components/ui/status-badges';
import { useAuth } from '@/hooks/useAuth';
import { REGISTRATION_STATUS_LABELS, formatDate, formatInputDate } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { AdminPharmacist, MediaAssetDto, RegistrationStatus } from '@/types/api';

interface PharmacistFormState {
  fullName: string;
  qualification: string;
  registrationNumber: string;
  stateCouncil: string;
  registrationStatus: RegistrationStatus;
  registrationValidUntil: string;
  effectiveFrom: string;
  effectiveTo: string;
  professionalSummary: string;
  isPrimary: boolean;
  internalNotes: string;
  photo: MediaAssetDto | null;
  document: MediaAssetDto | null;
}

const EMPTY_FORM: PharmacistFormState = {
  fullName: '',
  qualification: 'B.Pharm',
  registrationNumber: '',
  stateCouncil: 'Uttar Pradesh Pharmacy Council',
  registrationStatus: 'active',
  registrationValidUntil: '',
  effectiveFrom: '',
  effectiveTo: '',
  professionalSummary: '',
  isPrimary: false,
  internalNotes: '',
  photo: null,
  document: null,
};

export default function AdminPharmacistPage() {
  const { can } = useAuth();
  const canEdit = can('pharmacist:write');
  const canVerify = can('verification:manage');

  const [list, setList] = useState<AdminPharmacist[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PharmacistFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<MediaAssetDto | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await api.listAdminPharmacists());
    } catch {
      setFeedback({ tone: 'danger', message: 'Could not load pharmacist records.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, isPrimary: list.length === 0 });
    setModalOpen(true);
  }

  function openEdit(p: AdminPharmacist) {
    setEditingId(p.id);
    setForm({
      fullName: p.fullName,
      qualification: p.qualification,
      registrationNumber: p.registrationNumber,
      stateCouncil: p.stateCouncil,
      registrationStatus: p.registrationStatus,
      registrationValidUntil: formatInputDate(p.registrationValidUntil),
      effectiveFrom: formatInputDate(p.effectiveFrom),
      effectiveTo: formatInputDate(p.effectiveTo),
      professionalSummary: p.professionalSummary,
      isPrimary: p.isPrimary,
      internalNotes: p.internalNotes,
      photo: p.photo,
      document: p.document,
    });
    setModalOpen(true);
  }

  async function uploadAsset(file: File | undefined, purpose: 'pharmacist_photo' | 'pharmacist_document') {
    if (!file) return;
    setUploading(purpose);
    try {
      const asset = await api.uploadMedia(file, purpose);
      setForm((f) => (purpose === 'pharmacist_photo' ? { ...f, photo: asset } : { ...f, document: asset }));
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Upload failed.' });
    } finally {
      setUploading(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const payload = {
      fullName: form.fullName,
      qualification: form.qualification,
      registrationNumber: form.registrationNumber,
      stateCouncil: form.stateCouncil,
      registrationStatus: form.registrationStatus,
      registrationValidUntil: form.registrationValidUntil || null,
      effectiveFrom: form.effectiveFrom || null,
      effectiveTo: form.effectiveTo || null,
      professionalSummary: form.professionalSummary,
      isPrimary: form.isPrimary,
      internalNotes: form.internalNotes,
      photo: form.photo ? form.photo.id : null,
      document: form.document ? form.document.id : null,
    };
    try {
      if (editingId) {
        await api.updatePharmacist(editingId, payload);
        setFeedback({ tone: 'ok', message: 'Pharmacist record updated.' });
      } else {
        await api.createPharmacist(payload);
        setFeedback({
          tone: 'ok',
          message: 'Pharmacist added. Record consent and verify the registration certificate before publishing.',
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not save pharmacist.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleConsent(p: AdminPharmacist, publicDisplay: boolean) {
    setFeedback(null);
    try {
      await api.consentPharmacist(p.id, {
        publicDisplay,
        method: publicDisplay ? 'Written consent recorded in admin dashboard' : '',
      });
      await load();
      setFeedback({
        tone: 'ok',
        message: publicDisplay ? `Recorded public display consent for ${p.fullName}.` : `Consent withdrawn and record unpublished.`,
      });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not update consent.' });
    }
  }

  async function handleVerify(id: string, action: 'submit' | 'verify' | 'reject' | 'reset') {
    setFeedback(null);
    try {
      await api.verifyPharmacist(id, { action });
      await load();
      setFeedback({ tone: 'ok', message: 'Verification status updated.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Verification action failed.' });
    }
  }

  async function handlePublish(id: string, next: boolean) {
    setFeedback(null);
    try {
      await api.publishPharmacist(id, next);
      await load();
      setFeedback({ tone: 'ok', message: next ? 'Pharmacist published to public website.' : 'Pharmacist unpublished.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not update publication.' });
    }
  }

  async function handleDelete(p: AdminPharmacist) {
    if (!window.confirm(`Remove pharmacist record for ${p.fullName}?`)) return;
    try {
      await api.deletePharmacist(p.id);
      await load();
      setFeedback({ tone: 'ok', message: `Removed ${p.fullName}.` });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Dispensing Supervision</p>
          <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Registered Pharmacists</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Both pharmacist consent and certificate verification are required before a profile can be published publicly.
          </p>
        </div>
        {canEdit ? (
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add pharmacist
          </Button>
        ) : null}
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading pharmacists…</p>
      ) : list.length === 0 ? (
        <EmptyState
          title="No pharmacist profiles added yet"
          description="Add your registered pharmacist, upload their photograph and registration certificate, record consent and publish."
          action={canEdit ? <Button onClick={openNew}>Add pharmacist</Button> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {list.map((p) => {
            const readyToPublish = p.verificationStatus === 'verified' && p.consent?.publicDisplay;
            return (
              <Card key={p.id}>
                <CardContent className="p-5">
                  <div className="grid gap-6 md:grid-cols-12">
                    <div className="md:col-span-3 lg:col-span-2">
                      <div className="overflow-hidden rounded border border-line bg-canvas">
                        {p.photo ? (
                          <img src={p.photo.url} alt={`Portrait of ${p.fullName}`} className="aspect-[3/4] w-full object-cover" />
                        ) : (
                          <div className="flex aspect-[3/4] items-center justify-center p-2 text-center text-xs text-ink-muted">
                            No photo
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4 md:col-span-9 lg:col-span-10">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold text-ink">{p.fullName}</h2>
                            {p.isPrimary ? <Badge tone="neutral">Primary</Badge> : null}
                            <VerificationBadge status={p.verificationStatus} />
                            <Badge tone={p.consent?.publicDisplay ? 'ok' : 'warn'}>
                              {p.consent?.publicDisplay ? 'Consent recorded' : 'Consent required'}
                            </Badge>
                            <Badge tone={p.isPublished ? 'ok' : 'neutral'}>
                              {p.isPublished ? 'Published' : 'Unpublished'}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-ink-secondary">{p.qualification}</p>
                        </div>

                        {canEdit ? (
                          <div className="flex gap-2">
                            <Button variant="secondary" size="sm" onClick={() => openEdit(p)}>
                              Edit
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => void handleDelete(p)} aria-label={`Remove ${p.fullName}`}>
                              <Trash2 className="h-4 w-4 text-status-danger" />
                            </Button>
                          </div>
                        ) : null}
                      </div>

                      <dl className="grid gap-4 border-y border-line py-3.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <dt className="text-xs text-ink-muted">Registration No.</dt>
                          <dd className="mt-0.5 font-mono text-ink">{p.registrationNumber}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-ink-muted">State Council</dt>
                          <dd className="mt-0.5 text-ink">{p.stateCouncil}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-ink-muted">Status</dt>
                          <dd className="mt-0.5 text-ink">{REGISTRATION_STATUS_LABELS[p.registrationStatus]}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-ink-muted">Valid Until</dt>
                          <dd className="mt-0.5 text-ink">{formatDate(p.registrationValidUntil)}</dd>
                        </div>
                      </dl>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-canvas p-3 text-xs">
                        <div>
                          <p className="font-medium text-ink">Registration Certificate (private)</p>
                          <p className="text-ink-muted">{p.document ? p.document.originalName : 'No certificate uploaded'}</p>
                        </div>
                        {p.document ? (
                          <div className="flex gap-2">
                            <Button variant="secondary" size="sm" onClick={() => setPreviewDoc(p.document)}>
                              <Eye className="h-3.5 w-3.5" /> Preview
                            </Button>
                            <Button asChild variant="secondary" size="sm">
                              <a href={`${p.document.url}?download=1`}>
                                <Download className="h-3.5 w-3.5" /> Download
                              </a>
                            </Button>
                          </div>
                        ) : null}
                      </div>

                      {canEdit ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleConsent(p, !p.consent?.publicDisplay)}
                            >
                              {p.consent?.publicDisplay ? 'Withdraw consent' : 'Record display consent'}
                            </Button>

                            {p.verificationStatus === 'document_uploaded' ? (
                              <Button variant="secondary" size="sm" onClick={() => void handleVerify(p.id, 'submit')}>
                                Submit for verification
                              </Button>
                            ) : null}

                            {canVerify &&
                            (p.verificationStatus === 'document_uploaded' || p.verificationStatus === 'pending_verification') ? (
                              <>
                                <Button size="sm" onClick={() => void handleVerify(p.id, 'verify')}>
                                  Verify certificate
                                </Button>
                                <Button variant="danger" size="sm" onClick={() => void handleVerify(p.id, 'reject')}>
                                  Correction needed
                                </Button>
                              </>
                            ) : null}
                          </div>

                          <Button
                            variant={p.isPublished ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={!p.isPublished && !readyToPublish}
                            title={!readyToPublish ? 'Requires both verification and public display consent' : undefined}
                            onClick={() => void handlePublish(p.id, !p.isPublished)}
                          >
                            {p.isPublished ? 'Unpublish' : 'Publish to website'}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={editingId ? 'Edit pharmacist' : 'Add registered pharmacist'}
          description="Only details approved for public display appear on the website. Registration certificates stay private."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="fullName" label="Full name" required>
                <Input id="fullName" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
              </Field>
              <Field id="qualification" label="Qualification" required>
                <Input
                  id="qualification"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  placeholder="D.Pharm / B.Pharm / M.Pharm"
                  required
                />
              </Field>
              <Field id="registrationNumber" label="Registration number" required>
                <Input
                  id="registrationNumber"
                  value={form.registrationNumber}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                  required
                />
              </Field>
              <Field id="stateCouncil" label="State Pharmacy Council" required>
                <Input
                  id="stateCouncil"
                  value={form.stateCouncil}
                  onChange={(e) => setForm({ ...form, stateCouncil: e.target.value })}
                  required
                />
              </Field>
              <Field id="registrationStatus" label="Registration status">
                <Select
                  id="registrationStatus"
                  value={form.registrationStatus}
                  onChange={(e) => setForm({ ...form, registrationStatus: e.target.value as RegistrationStatus })}
                >
                  <option value="active">Active</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                  <option value="unknown">Status not confirmed</option>
                </Select>
              </Field>
              <Field id="registrationValidUntil" label="Registration valid until">
                <Input
                  id="registrationValidUntil"
                  type="date"
                  value={form.registrationValidUntil}
                  onChange={(e) => setForm({ ...form, registrationValidUntil: e.target.value })}
                />
              </Field>
              <Field id="effectiveFrom" label="Associated from">
                <Input
                  id="effectiveFrom"
                  type="date"
                  value={form.effectiveFrom}
                  onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
                />
              </Field>
              <Field id="effectiveTo" label="Associated until (optional)">
                <Input
                  id="effectiveTo"
                  type="date"
                  value={form.effectiveTo}
                  onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })}
                />
              </Field>
            </div>

            <Field id="professionalSummary" label="Public professional summary">
              <Textarea
                id="professionalSummary"
                rows={3}
                value={form.professionalSummary}
                onChange={(e) => setForm({ ...form, professionalSummary: e.target.value })}
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-line bg-canvas p-3">
                <p className="text-xs font-medium text-ink">Photograph (public if published)</p>
                {form.photo ? (
                  <img src={form.photo.url} alt="Preview" className="mt-2 h-24 w-20 rounded border border-line object-cover" />
                ) : (
                  <p className="mt-1 text-xs text-ink-muted">No photo uploaded.</p>
                )}
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading === 'pharmacist_photo' ? 'Uploading…' : 'Upload photo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => void uploadAsset(e.target.files?.[0], 'pharmacist_photo')}
                  />
                </label>
              </div>

              <div className="rounded border border-line bg-canvas p-3">
                <p className="text-xs font-medium text-ink">Registration certificate (private)</p>
                <p className="mt-1 truncate text-xs text-ink-muted">
                  {form.document ? form.document.originalName : 'No certificate uploaded.'}
                </p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading === 'pharmacist_document' ? 'Uploading…' : 'Upload PDF/Image'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => void uploadAsset(e.target.files?.[0], 'pharmacist_document')}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
                className="h-4 w-4 rounded border-line-strong"
              />
              Display as primary supervising pharmacist on the homepage
            </label>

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
              <Button type="submit" disabled={saving || Boolean(uploading)}>
                {saving ? 'Saving…' : 'Save pharmacist'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent title={previewDoc?.originalName ?? 'Certificate preview'} className="max-w-3xl">
          {previewDoc ? (
            <div className="space-y-4">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img src={previewDoc.url} alt={previewDoc.originalName} className="max-h-[65vh] w-full rounded border border-line object-contain" />
              ) : (
                <iframe title={previewDoc.originalName} src={previewDoc.url} className="h-[65vh] w-full rounded border border-line" />
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
