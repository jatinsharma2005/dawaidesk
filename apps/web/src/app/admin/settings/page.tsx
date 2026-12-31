'use client';

import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/lib/utils';
import { ApiClientError, api } from '@/services/api';
import type { AdminPharmacy, AdminUserAccount, Role } from '@/types/api';

export default function AdminSettingsPage() {
  const { user, can } = useAuth();
  const canEditSettings = can('settings:write');
  const canManageUsers = can('users:manage');

  const [pharmacy, setPharmacy] = useState<AdminPharmacy | null>(null);
  const [users, setUsers] = useState<AdminUserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'danger'; message: string } | null>(null);

  // Settings form
  const [publicUrl, setPublicUrl] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [directionsUrl, setDirectionsUrl] = useState('');
  const [reviewInterval, setReviewInterval] = useState('7');
  const [hospitalMode, setHospitalMode] = useState(false);
  const [showGenericName, setShowGenericName] = useState(true);
  const [showPtr, setShowPtr] = useState(false);
  const [showPtc, setShowPtc] = useState(false);
  const [publicNote, setPublicNote] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // New user form (owner only)
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newRole, setNewRole] = useState<Role>('admin');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    Promise.all([api.getAdminPharmacy(), canManageUsers ? api.listUsers() : Promise.resolve([])])
      .then(([p, u]) => {
        setPharmacy(p);
        setPublicUrl(p.website?.publicUrl ?? '');
        setEmbedUrl(p.map?.embedUrl ?? '');
        setDirectionsUrl(p.map?.directionsUrl ?? '');
        setReviewInterval(String(p.inventoryReviewIntervalDays ?? 7));
        setHospitalMode(Boolean(p.disclosure?.hospitalModeEnabled));
        setShowGenericName(Boolean(p.disclosure?.showGenericName));
        setShowPtr(Boolean(p.disclosure?.showPtr));
        setShowPtc(Boolean(p.disclosure?.showPtc));
        setPublicNote(p.disclosure?.publicNote ?? '');
        setUsers(u);
      })
      .catch(() => setFeedback({ tone: 'danger', message: 'Could not load settings.' }))
      .finally(() => setLoading(false));
  }, [canManageUsers]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      const updated = await api.updateSettings({
        website: { publicUrl },
        map: { embedUrl, directionsUrl },
        inventoryReviewIntervalDays: Number(reviewInterval) || 7,
        disclosure: {
          hospitalModeEnabled: pharmacy?.category === 'hospital' ? hospitalMode : false,
          showGenericName,
          showPtr,
          showPtc,
          publicNote,
        },
      });
      setPharmacy(updated);
      setFeedback({ tone: 'ok', message: 'Settings saved.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not save settings.' });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setSavingPwd(true);
    setFeedback(null);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback({ tone: 'ok', message: 'Password updated. All other browser sessions have been signed out.' });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Password change failed.' });
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    setFeedback(null);
    try {
      const created = await api.createUser({ name: newName, email: newEmail, password: newUserPassword, role: newRole });
      setUsers((prev) => [...prev, created]);
      setNewName('');
      setNewEmail('');
      setNewUserPassword('');
      setFeedback({ tone: 'ok', message: `Created ${created.role} account for ${created.name}.` });
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not create user.' });
    } finally {
      setCreatingUser(false);
    }
  }

  async function toggleUserActive(target: AdminUserAccount) {
    try {
      const updated = await api.updateUser(target.id, { isActive: !target.isActive });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
    } catch (err) {
      setFeedback({ tone: 'danger', message: err instanceof ApiClientError ? err.message : 'Could not update user.' });
    }
  }

  if (loading) return <p className="text-sm text-ink-muted">Loading settings…</p>;

  const isHospital = pharmacy?.category === 'hospital';

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Configuration</p>
        <h1 className="heading-editorial mt-1 text-2xl font-normal sm:text-3xl">Settings</h1>
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {canEditSettings ? (
        <form onSubmit={saveSettings} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Public Website & Maps</CardTitle>
              <CardDescription>The public website URL is encoded directly into your counter QR code.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field
                id="publicUrl"
                label="Public website URL"
                hint="Example: https://aarogyamedical.in (no placeholder URLs in production)."
              >
                <Input id="publicUrl" type="url" value={publicUrl} onChange={(e) => setPublicUrl(e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="embedUrl"
                  label="Google Maps embed URL (optional)"
                  hint='Use the iframe src from Google Maps "Embed a map" (starts with https://www.google.com/maps/embed?).'
                >
                  <Input id="embedUrl" value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} />
                </Field>
                <Field id="directionsUrl" label="Google Maps directions link (optional)">
                  <Input id="directionsUrl" value={directionsUrl} onChange={(e) => setDirectionsUrl(e.target.value)} />
                </Field>
              </div>
              <Field id="reviewInterval" label="Inventory review reminder interval (days)" hint="Default: 7 days (weekly stock review).">
                <Input
                  id="reviewInterval"
                  type="number"
                  min={1}
                  max={90}
                  value={reviewInterval}
                  onChange={(e) => setReviewInterval(e.target.value)}
                  className="max-w-[160px]"
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Hospital Pharmacy Disclosure Support</CardTitle>
              <CardDescription>
                Configurable medicine disclosure columns applicable only to hospital or nursing-home pharmacies. Retail pharmacies do not show PTR/PTC unless configured in hospital mode.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isHospital ? (
                <Alert tone="neutral">
                  Current pharmacy category is <strong>{pharmacy?.category}</strong>. To enable hospital-specific disclosures (PTR, PTC, generic column), change the category to <strong>Hospital Pharmacy</strong> under Pharmacy Profile first.
                </Alert>
              ) : null}

              <label className="flex items-center gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  disabled={!isHospital}
                  checked={isHospital && hospitalMode}
                  onChange={(e) => setHospitalMode(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong"
                />
                Enable hospital pharmacy medicine disclosure mode
              </label>

              {isHospital && hospitalMode ? (
                <div className="space-y-3 rounded border border-line bg-canvas p-4">
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={showGenericName} onChange={(e) => setShowGenericName(e.target.checked)} />
                    Show dedicated Generic Name column
                  </label>
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={showPtr} onChange={(e) => setShowPtr(e.target.checked)} />
                    Show PTR (Price to Retailer)
                  </label>
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={showPtc} onChange={(e) => setShowPtc(e.target.checked)} />
                    Show PTC (Price to Consumer)
                  </label>
                  <Field id="publicNote" label="Applicable disclosure note (optional)">
                    <Textarea id="publicNote" rows={2} value={publicNote} onChange={(e) => setPublicNote(e.target.value)} />
                  </Field>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={savingSettings}>
              {savingSettings ? 'Saving…' : 'Save settings'}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Account Password */}
      <Card>
        <CardHeader>
          <CardTitle>Change Your Password</CardTitle>
          <CardDescription>Signed in as {user?.email}. Use at least 10 characters with letters and numbers.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="grid max-w-xl gap-4 sm:grid-cols-2">
            <Field id="curPwd" label="Current password" required>
              <Input
                id="curPwd"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </Field>
            <Field id="newPwd" label="New password" required>
              <Input
                id="newPwd"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary" disabled={savingPwd}>
                {savingPwd ? 'Updating…' : 'Update password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Team Access (Owner Only) */}
      {canManageUsers ? (
        <Card>
          <CardHeader>
            <CardTitle>Administrator Accounts</CardTitle>
            <CardDescription>Role-based access control: Owners can verify records and manage accounts; Admins manage records; Staff update inventory.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="divide-y divide-line rounded border border-line">
              {users.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">
                      {u.name} <span className="ml-1 font-normal text-ink-muted">({u.email})</span>
                    </p>
                    <p className="text-xs text-ink-muted">Last login: {formatDateTime(u.lastLoginAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{u.role}</Badge>
                    <Badge tone={u.isActive ? 'ok' : 'danger'}>{u.isActive ? 'Active' : 'Disabled'}</Badge>
                    {u.id !== user?.id ? (
                      <Button variant="secondary" size="sm" onClick={() => void toggleUserActive(u)}>
                        {u.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateUser} className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field id="u-name" label="Full name" required>
                <Input id="u-name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
              </Field>
              <Field id="u-email" label="Email" required>
                <Input id="u-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
              </Field>
              <Field id="u-pwd" label="Temporary password" required>
                <Input id="u-pwd" type="password" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} required />
              </Field>
              <Field id="u-role" label="Role">
                <Select id="u-role" value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                  <option value="admin">Admin</option>
                  <option value="staff">Staff (Inventory only)</option>
                  <option value="owner">Owner</option>
                </Select>
              </Field>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" disabled={creatingUser}>
                  {creatingUser ? 'Adding account…' : 'Add administrator account'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
