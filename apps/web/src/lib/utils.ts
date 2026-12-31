import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Address, Availability, PharmacyCategory, RegistrationStatus, VerificationStatus, Weekday } from '@/types/api';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return 'Not recorded';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return 'Never';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatInputDate(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function formatAddress(addr: Address | undefined): string {
  if (!addr) return '';
  const parts = [addr.line1, addr.line2, addr.locality, addr.city, addr.state].filter(Boolean);
  const joined = parts.join(', ');
  return addr.pincode ? `${joined} — ${addr.pincode}` : joined;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatCurrencyInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount);
}

export const DAY_LABELS: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export const CATEGORY_LABELS: Record<PharmacyCategory, string> = {
  retail: 'Retail Pharmacy',
  hospital: 'Hospital Pharmacy',
  other: 'Licensed Pharmacy',
};

export const AVAILABILITY_META: Record<Availability, { label: string; tone: 'ok' | 'warn' | 'danger' }> = {
  in_stock: { label: 'In Stock', tone: 'ok' },
  limited: { label: 'Limited Availability', tone: 'warn' },
  out_of_stock: { label: 'Out of Stock', tone: 'danger' },
};

export const VERIFICATION_META: Record<VerificationStatus, { label: string; tone: 'ok' | 'warn' | 'danger' | 'neutral' }> = {
  not_submitted: { label: 'No document', tone: 'neutral' },
  document_uploaded: { label: 'Document uploaded', tone: 'neutral' },
  pending_verification: { label: 'Pending verification', tone: 'warn' },
  verified: { label: 'Verified by pharmacy', tone: 'ok' },
  rejected: { label: 'Correction needed', tone: 'danger' },
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  active: 'Active',
  expired: 'Expired',
  suspended: 'Suspended',
  unknown: 'Status not confirmed',
};

export const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Ointment',
  'Cream',
  'Gel',
  'Drops',
  'Inhaler',
  'Powder',
  'Solution',
  'Lotion',
  'Spray',
  'Device',
  'Other',
] as const;

export const INVENTORY_DISCLAIMER =
  'Medicine availability may change. Please contact the pharmacy directly to confirm current stock. This website does not provide medical advice or sell medicines online.';
