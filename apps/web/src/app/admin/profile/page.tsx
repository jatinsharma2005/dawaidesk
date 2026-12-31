'use client';

import { useEffect, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { DAY_LABELS, formatBytes } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { AdminPharmacy, OperatingHour, PharmacyCategory, Weekday } from '@/types/api';

const DEFAULT_HOURS: OperatingHour[] = (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as Weekday[]).map((day) => ({
  day,
  open: '09:00',
  close: '21:00',
  closed: day === 'sun',
}));

export default function AdminProfilePage() {
  const { can } = useAuth();
  const canEdit = can('pharmacy:write');

  const [pharmacy, setPharmacy] = useState<AdminPharmacy | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);
  const [docLabel, setDocLabel] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PharmacyCategory>('retail');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [tagline, setTagline] = useState('');
  const [about, setAbout] = useState('');
  const [establishedYear, setEstablishedYear] = useState('');
  const [licenceHolderName, setLicenceHolderName] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [hours, setHours] = useState<OperatingHour[]>(DEFAULT_HOURS);
  const [hoursNote, setHoursNote] = useState('');

  function hydrate(p: AdminPharmacy) {
    setPharmacy(p);
    setName(p.name ?? '');
    setCategory(p.category ?? 'retail');
    setCategoryLabel(p.categoryLabel ?? '');
    setTagline(p.tagline ?? '');
    setAbout(p.about ?? '');
    setEstablishedYear(p.establishedYear ? String(p.establishedYear) : '');
    setLicenceHolderName(p.licenceHolderName ?? '');
    setLine1(p.address?.line1 ?? '');
    setLine2(p.address?.line2 ?? '');
    setLocality(p.address?.locality ?? '');
    setCity(p.address?.city ?? '');
    setDistrict(p.address?.district ?? '');
    setStateName(p.address?.state ?? '');
    setPincode(p.address?.pincode ?? '');
    setPhone(p.contact?.phone ?? '');
    setAlternatePhone(p.contact?.alternatePhone ?? '');
    setEmail(p.contact?.email ?? '');
    setHours(p.operatingHours?.length ? p.operatingHours : DEFAULT_HOURS);
    setHoursNote(p.hoursNote ?? '');
  }

  useEffect(() => {
    api
      .getAdminPharmacy()
      .then(hydrate)
      .catch(() => setFeedback({ tone: 'danger', message: 'Could not load pharmacy profile.' }))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await api.updatePharmacy({
        name,
        category,
        categoryLabel,
        tagline,
        about,
        establishedYear: establishedYear ? Number(establishedYear) : null,
        licenceHolderName,
        address: { line1, line2, locality, city, district, state: stateName, pincode, country: 'India' },
        contact: { phone, alternatePhone, email },
        operatingHours: hours,
        hoursNote,
      });
      hydrate(updated);
      setFeedback({ tone: 'ok', message: 'Pharmacy profile saved. Public website updated automatically.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        message: err instanceof ApiClientError ? err.message : 'Failed to save pharmacy profile.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file || !canEdit) return;
    setUploading('logo');
    setFeedback(null);
    try {
      const asset = await api.uploadMedia(file, 'logo');
      const updated = await api.updatePharmacy({ logo: asset.id });
      hydrate(updated);
      setFeedback({ tone: 'ok', message: 'Pharmacy logo updated.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Logo upload failed.' });
    } finally {
      setUploading(null);
    }
  }

  async function handleRemoveLogo() {
    if (!canEdit) return;
    setUploading('logo');
    try {
      const updated = await api.updatePharmacy({ logo: null });
      hydrate(updated);
      setFeedback({ tone: 'ok', message: 'Pharmacy logo removed.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not remove logo.' });
    } finally {
      setUploading(null);
    }
  }

  async function handleDocumentUpload(file: File | undefined) {
    if (!file || !canEdit || !pharmacy) return;
    const label = docLabel.trim() || file.name;
    setUploading('doc');
    setFeedback(null);
    try {
      const asset = await api.uploadMedia(file, 'pharmacy_document');
      const nextDocs = [
        ...pharmacy.documents.filter((d) => d.asset).map((d) => ({ asset: d.asset!.id, label: d.label })),
        { asset: asset.id, label },
      ];
      const updated = await api.updatePharmacy({ documents: nextDocs });
      hydrate(updated);
      setDocLabel('');
      setFeedback({ tone: 'ok', message: 'Supporting document stored privately.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Document upload failed.' });
    } finally {
      setUploading(null);
    }
  }

  async function handleRemoveDocument(docId: string) {
    if (!canEdit || !pharmacy) return;
    const nextDocs = pharmacy.documents
      .filter((d) => d.id !== docId && d.asset)
      .map((d) => ({ asset: d.asset!.id, label: d.label }));
    try {
      const updated = await api.updatePharmacy({ documents: nextDocs });
      hydrate(updated);
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not remove document.' });
    }
  }

  function updateHour(day: Weekday, patch: Partial<OperatingHour>) {
    setHours((prev) => prev.map((h) => (h.day === day ? { ...h, ...patch } : h)));
  }

  if (loading) return <p className="text-sm text-ink-muted">Loading pharmacy profile…</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Public Identity</p>
        <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Pharmacy Profile</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Saved details appear immediately on the public pharmacy website. Supporting documents remain private.
        </p>
      </div>

      {!canEdit ? (
        <Alert tone="neutral">Your account has read-only access to the pharmacy profile.</Alert>
      ) : null}

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identity & Category</CardTitle>
            <CardDescription>Basic details displayed in the header, homepage and About page.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Pharmacy name" required>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} required />
            </Field>
            <Field id="licenceHolderName" label="Licence-holder name">
              <Input
                id="licenceHolderName"
                value={licenceHolderName}
                onChange={(e) => setLicenceHolderName(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field
              id="category"
              label="Pharmacy category"
              hint="Hospital pharmacy mode can only be enabled in Settings when category is Hospital Pharmacy."
            >
              <Select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PharmacyCategory)}
                disabled={!canEdit}
              >
                <option value="retail">Retail Pharmacy</option>
                <option value="hospital">Hospital Pharmacy</option>
                <option value="other">Other Licensed Pharmacy Category</option>
              </Select>
            </Field>
            <Field id="categoryLabel" label="Display category label" hint="Optional custom label shown publicly.">
              <Input
                id="categoryLabel"
                value={categoryLabel}
                onChange={(e) => setCategoryLabel(e.target.value)}
                placeholder="e.g. Retail Pharmacy"
                disabled={!canEdit}
              />
            </Field>
            <Field id="establishedYear" label="Year established">
              <Input
                id="establishedYear"
                type="number"
                min={1900}
                max={2100}
                value={establishedYear}
                onChange={(e) => setEstablishedYear(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field id="tagline" label="Short introduction (tagline)">
              <Input id="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="about" label="About the pharmacy" className="sm:col-span-2">
              <Textarea id="about" rows={4} value={about} onChange={(e) => setAbout(e.target.value)} disabled={!canEdit} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registered Premises Address & Contact</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field id="line1" label="Address line 1" className="sm:col-span-2">
              <Input id="line1" value={line1} onChange={(e) => setLine1(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="line2" label="Address line 2 / Landmark">
              <Input id="line2" value={line2} onChange={(e) => setLine2(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="locality" label="Locality / Area">
              <Input id="locality" value={locality} onChange={(e) => setLocality(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="city" label="City">
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="district" label="District">
              <Input id="district" value={district} onChange={(e) => setDistrict(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="stateName" label="State">
              <Input id="stateName" value={stateName} onChange={(e) => setStateName(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="pincode" label="PIN code" hint="6-digit Indian postal PIN code">
              <Input id="pincode" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="phone" label="Primary phone">
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!canEdit} />
            </Field>
            <Field id="alternatePhone" label="Alternate phone">
              <Input
                id="alternatePhone"
                value={alternatePhone}
                onChange={(e) => setAlternatePhone(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field id="email" label="Public email" className="sm:col-span-2">
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canEdit} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operating Hours</CardTitle>
            <CardDescription>24-hour format (HH:MM). Displayed on the homepage and Contact page.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="divide-y divide-line">
              {hours.map((h) => (
                <div key={h.day} className="grid grid-cols-1 items-center gap-3 py-2.5 sm:grid-cols-12">
                  <span className="text-sm font-medium text-ink sm:col-span-3">{DAY_LABELS[h.day]}</span>
                  <label className="flex items-center gap-2 text-xs text-ink-secondary sm:col-span-3">
                    <input
                      type="checkbox"
                      checked={h.closed}
                      disabled={!canEdit}
                      onChange={(e) => updateHour(h.day, { closed: e.target.checked })}
                      className="h-4 w-4 rounded border-line-strong"
                    />
                    Closed
                  </label>
                  <div className="flex items-center gap-2 sm:col-span-6">
                    <Input
                      type="time"
                      aria-label={`${DAY_LABELS[h.day]} opening time`}
                      value={h.open}
                      disabled={!canEdit || h.closed}
                      onChange={(e) => updateHour(h.day, { open: e.target.value })}
                    />
                    <span className="text-xs text-ink-muted">to</span>
                    <Input
                      type="time"
                      aria-label={`${DAY_LABELS[h.day]} closing time`}
                      value={h.close}
                      disabled={!canEdit || h.closed}
                      onChange={(e) => updateHour(h.day, { close: e.target.value })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <Field id="hoursNote" label="Hours note" hint="Optional holiday or call-ahead note.">
              <Input id="hoursNote" value={hoursNote} onChange={(e) => setHoursNote(e.target.value)} disabled={!canEdit} />
            </Field>
          </CardContent>
        </Card>

        {canEdit ? (
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving changes…' : 'Save pharmacy profile'}
            </Button>
          </div>
        ) : null}
      </form>

      {/* Logo & Private Supporting Documents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pharmacy Logo</CardTitle>
            <CardDescription>Displayed in the public website header (PNG, JPG or WebP, max 5 MB).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pharmacy?.logo ? (
              <div className="flex items-center gap-4">
                <img
                  src={pharmacy.logo.url}
                  alt="Pharmacy logo preview"
                  className="h-16 w-16 rounded border border-line bg-canvas object-contain p-1"
                />
                <div className="min-w-0 flex-1 text-xs text-ink-muted">
                  <p className="truncate font-medium text-ink">{pharmacy.logo.originalName}</p>
                  <p>{formatBytes(pharmacy.logo.size)}</p>
                </div>
                {canEdit ? (
                  <Button variant="secondary" size="sm" onClick={() => void handleRemoveLogo()} disabled={uploading === 'logo'}>
                    Remove
                  </Button>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">No logo uploaded; the public header uses a typographic monogram.</p>
            )}
            {canEdit ? (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-subtle">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading === 'logo' ? 'Uploading…' : 'Upload logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                />
              </label>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Supporting Documents (Private)</CardTitle>
            <CardDescription>Stored securely for internal administration only — never shown publicly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pharmacy?.documents?.length ? (
              <ul className="divide-y divide-line text-sm">
                {pharmacy.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{doc.label}</p>
                      {doc.asset ? (
                        <p className="truncate text-xs text-ink-muted">
                          {doc.asset.originalName} · {formatBytes(doc.asset.size)}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      {doc.asset ? (
                        <a
                          href={`${doc.asset.url}?download=1`}
                          className="rounded p-1.5 text-ink-secondary hover:bg-subtle hover:text-ink"
                          aria-label={`Download ${doc.label}`}
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      ) : null}
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => void handleRemoveDocument(doc.id)}
                          aria-label={`Remove ${doc.label}`}
                          className="rounded p-1.5 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No supporting documents attached yet.</p>
            )}
            {canEdit ? (
              <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
                <div className="min-w-[180px] flex-1">
                  <Field id="docLabel" label="Document label">
                    <Input
                      id="docLabel"
                      value={docLabel}
                      onChange={(e) => setDocLabel(e.target.value)}
                      placeholder="e.g. Premises Lease Agreement"
                    />
                  </Field>
                </div>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded border border-line-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploading === 'doc' ? 'Uploading…' : 'Upload PDF/Image'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleDocumentUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
