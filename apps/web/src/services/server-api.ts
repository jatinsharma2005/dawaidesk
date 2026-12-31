import type { PublicComplianceData, PublicInventoryItem, PaginationMeta, PublicSiteData } from '@/types/api';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

async function serverFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success: boolean; data: T };
    return json.success ? json.data : null;
  } catch {
    return null;
  }
}

export async function fetchPublicSiteData(): Promise<PublicSiteData | null> {
  return serverFetch<PublicSiteData>('/api/pharmacy');
}

export async function fetchPublicCompliance(): Promise<PublicComplianceData | null> {
  return serverFetch<PublicComplianceData>('/api/public/compliance');
}

export async function fetchInitialInventory(): Promise<{
  items: PublicInventoryItem[];
  meta: PaginationMeta & { categories: string[]; inventoryLastUpdatedAt: string | null; disclosure: PublicSiteData['pharmacy']['disclosure'] };
} | null> {
  try {
    const res = await fetch(`${API_BASE}/api/inventory?limit=25`, { cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      success: boolean;
      data: PublicInventoryItem[];
      meta: PaginationMeta & { categories: string[]; inventoryLastUpdatedAt: string | null; disclosure: PublicSiteData['pharmacy']['disclosure'] };
    };
    if (!json.success) return null;
    return { items: json.data, meta: json.meta };
  } catch {
    return null;
  }
}
