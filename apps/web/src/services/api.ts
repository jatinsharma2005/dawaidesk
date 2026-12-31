import type {
  AdminInventoryItem,
  AdminLicence,
  AdminPharmacist,
  AdminPharmacy,
  AdminUserAccount,
  AuditLogDto,
  AuthUser,
  ComplianceItemDto,
  ComplianceReport,
  ImportConfirmResult,
  ImportPreviewDto,
  MediaAssetDto,
  OverviewData,
  PaginationMeta,
  PublicInventoryItem,
  QrInfoDto,
} from '@/types/api';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

interface Envelope<T, M = Record<string, unknown>> {
  success: boolean;
  data: T;
  meta?: M;
  error?: { code: string; message: string; details?: Array<{ field?: string; message: string }> };
}

async function request<T, M = Record<string, unknown>>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T; meta?: M }> {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(!isFormData && options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(path, {
    credentials: 'include',
    ...options,
    headers,
  });

  const payload = (await res.json().catch(() => null)) as Envelope<T, M> | null;

  if (!res.ok || !payload?.success) {
    throw new ApiClientError(
      res.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? 'The request could not be completed. Please try again.',
      payload?.error?.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Auth
  login: (body: { email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  logout: () => request<{ signedOut: boolean }>('/api/auth/logout', { method: 'POST' }).then((r) => r.data),
  me: () => request<{ user: AuthUser }>('/api/auth/me').then((r) => r.data.user),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ changed: boolean }>('/api/auth/password', { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),

  // Users
  listUsers: () => request<AdminUserAccount[]>('/api/admin/users').then((r) => r.data),
  createUser: (body: { name: string; email: string; password: string; role: string }) =>
    request<AdminUserAccount>('/api/admin/users', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  updateUser: (id: string, body: { name?: string; role?: string; isActive?: boolean }) =>
    request<AdminUserAccount>(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),

  // Overview & Pharmacy
  getOverview: () => request<OverviewData>('/api/admin/overview').then((r) => r.data),
  getAdminPharmacy: () => request<AdminPharmacy>('/api/admin/pharmacy').then((r) => r.data),
  updatePharmacy: (body: Record<string, unknown>) =>
    request<AdminPharmacy>('/api/pharmacy', { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),
  updateSettings: (body: Record<string, unknown>) =>
    request<AdminPharmacy>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),

  // Licences
  listAdminLicences: () => request<AdminLicence[]>('/api/admin/licence').then((r) => r.data),
  createLicence: (body: Record<string, unknown>) =>
    request<AdminLicence>('/api/licence', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  updateLicence: (id: string, body: Record<string, unknown>) =>
    request<AdminLicence>(`/api/licence/${id}`, { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),
  deleteLicence: (id: string) =>
    request<{ deleted: boolean }>(`/api/licence/${id}`, { method: 'DELETE' }).then((r) => r.data),
  verifyLicence: (id: string, body: { action: 'submit' | 'verify' | 'reject' | 'reset'; note?: string }) =>
    request<AdminLicence>(`/api/licence/${id}/verification`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  publishLicence: (id: string, isPublished: boolean) =>
    request<AdminLicence>(`/api/licence/${id}/publish`, { method: 'PUT', body: JSON.stringify({ isPublished }) }).then((r) => r.data),

  // Pharmacists
  listAdminPharmacists: () => request<AdminPharmacist[]>('/api/admin/pharmacist').then((r) => r.data),
  createPharmacist: (body: Record<string, unknown>) =>
    request<AdminPharmacist>('/api/pharmacist', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  updatePharmacist: (id: string, body: Record<string, unknown>) =>
    request<AdminPharmacist>(`/api/pharmacist/${id}`, { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),
  deletePharmacist: (id: string) =>
    request<{ deleted: boolean }>(`/api/pharmacist/${id}`, { method: 'DELETE' }).then((r) => r.data),
  consentPharmacist: (id: string, body: { publicDisplay: boolean; method?: string }) =>
    request<AdminPharmacist>(`/api/pharmacist/${id}/consent`, { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),
  verifyPharmacist: (id: string, body: { action: 'submit' | 'verify' | 'reject' | 'reset'; note?: string }) =>
    request<AdminPharmacist>(`/api/pharmacist/${id}/verification`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  publishPharmacist: (id: string, isPublished: boolean) =>
    request<AdminPharmacist>(`/api/pharmacist/${id}/publish`, { method: 'PUT', body: JSON.stringify({ isPublished }) }).then((r) => r.data),

  // Public Inventory (client-side interactive search)
  listPublicInventory: (params: { q?: string; category?: string; availability?: string; page?: number; limit?: number; sort?: string }) =>
    request<
      PublicInventoryItem[],
      PaginationMeta & { categories: string[]; inventoryLastUpdatedAt: string | null; disclosure: AdminPharmacy['disclosure'] }
    >(`/api/inventory${toQuery(params)}`),

  // Admin Inventory
  listAdminInventory: (params: {
    q?: string;
    category?: string;
    manufacturer?: string;
    availability?: string;
    published?: string;
    page?: number;
    limit?: number;
    sort?: string;
  }) =>
    request<AdminInventoryItem[], PaginationMeta & { categories: string[]; manufacturers: string[] }>(
      `/api/admin/inventory${toQuery(params)}`,
    ),
  createInventoryItem: (body: Record<string, unknown>) =>
    request<AdminInventoryItem>('/api/inventory', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),
  updateInventoryItem: (id: string, body: Record<string, unknown>) =>
    request<AdminInventoryItem>(`/api/inventory/${id}`, { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.data),
  deleteInventoryItem: (id: string) =>
    request<{ deleted: boolean }>(`/api/inventory/${id}`, { method: 'DELETE' }).then((r) => r.data),

  // Bulk Import
  previewImport: (file: File, mapping?: Record<string, string | null>) => {
    const fd = new FormData();
    fd.append('file', file);
    if (mapping) fd.append('mapping', JSON.stringify(mapping));
    return request<ImportPreviewDto>('/api/inventory/import/preview', { method: 'POST', body: fd }).then((r) => r.data);
  },
  confirmImport: (body: { rows: Array<{ rowNumber: number; data: Record<string, unknown> }>; onExisting: 'skip' | 'update' }) =>
    request<ImportConfirmResult>('/api/inventory/import/confirm', { method: 'POST', body: JSON.stringify(body) }).then((r) => r.data),

  // Compliance
  getCompliance: () => request<ComplianceReport>('/api/compliance').then((r) => r.data),
  updateComplianceItem: (id: string, body: Record<string, unknown>) =>
    request<{ item: ComplianceItemDto; summary: ComplianceReport['summary'] }>(`/api/compliance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }).then((r) => r.data),

  // Audit
  listAuditLogs: (params: { page?: number; limit?: number; entity?: string; action?: string }) =>
    request<AuditLogDto[], PaginationMeta & { entities: string[] }>(`/api/audit-logs${toQuery(params)}`),

  // QR
  getQr: () => request<QrInfoDto>('/api/qr').then((r) => r.data),
  generateQr: (body: { size?: number; margin?: number } = {}) =>
    request<{ pharmacyName: string; url: string; generatedAt: string; png: string; svg: string }>('/api/qr/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    }).then((r) => r.data),

  // Media upload
  uploadMedia: (file: File, purpose: string) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('purpose', purpose);
    return request<MediaAssetDto>('/api/admin/media', { method: 'POST', body: fd }).then((r) => r.data);
  },
};
