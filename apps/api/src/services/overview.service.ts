import { AuditLog, DrugLicence, InventoryItem, Pharmacist, type PharmacyDoc } from '../models';
import { getComplianceReport, nextStockReviewDate } from './compliance.service';

interface Notification {
  id: string;
  level: 'warning' | 'info' | 'critical';
  message: string;
  href: string;
}

const DAY = 86_400_000;

export async function buildOverview(pharmacy: PharmacyDoc) {
  const pid = pharmacy._id;
  const now = new Date();
  const [licences, pharmacists, inventoryAgg, recentActivity, compliance] = await Promise.all([
    DrugLicence.find({ pharmacy: pid }).lean(),
    Pharmacist.find({ pharmacy: pid }).lean(),
    InventoryItem.aggregate<{ _id: string; count: number; published: number }>([
      { $match: { pharmacy: pid } },
      { $group: { _id: '$availability', count: { $sum: 1 }, published: { $sum: { $cond: ['$isPublished', 1, 0] } } } },
    ]),
    AuditLog.find({ pharmacy: pid }).sort({ createdAt: -1 }).limit(8).lean(),
    getComplianceReport(pharmacy),
  ]);

  const byStatus = Object.fromEntries(inventoryAgg.map((r) => [r._id, r]));
  const total = inventoryAgg.reduce((s, r) => s + r.count, 0);
  const published = inventoryAgg.reduce((s, r) => s + r.published, 0);

  const publishedLicence = licences.find((l) => l.isPublished);
  const publishedPharmacist = pharmacists.find((p) => p.isPublished);

  const checks: Array<{ label: string; done: boolean; href: string }> = [
    { label: 'Pharmacy name', done: Boolean(pharmacy.name), href: '/admin/profile' },
    { label: 'Pharmacy category', done: Boolean(pharmacy.category), href: '/admin/profile' },
    { label: 'Pharmacy description', done: Boolean(pharmacy.about), href: '/admin/profile' },
    { label: 'Licence-holder name', done: Boolean(pharmacy.licenceHolderName), href: '/admin/profile' },
    { label: 'Street address', done: Boolean(pharmacy.address?.line1), href: '/admin/profile' },
    { label: 'City and PIN code', done: Boolean(pharmacy.address?.city && pharmacy.address?.pincode), href: '/admin/profile' },
    { label: 'Phone number', done: Boolean(pharmacy.contact?.phone), href: '/admin/profile' },
    { label: 'Email address', done: Boolean(pharmacy.contact?.email), href: '/admin/profile' },
    { label: 'Operating hours', done: (pharmacy.operatingHours?.length ?? 0) > 0, href: '/admin/profile' },
    { label: 'Pharmacy logo', done: Boolean(pharmacy.logo), href: '/admin/profile' },
    { label: 'Published drug licence', done: Boolean(publishedLicence), href: '/admin/licence' },
    { label: 'Published pharmacist', done: Boolean(publishedPharmacist), href: '/admin/pharmacist' },
    { label: 'Pharmacist photograph', done: Boolean(publishedPharmacist?.photo), href: '/admin/pharmacist' },
    { label: 'Public website URL', done: Boolean(pharmacy.website?.publicUrl), href: '/admin/settings' },
    { label: 'At least one published medicine', done: published > 0, href: '/admin/inventory' },
  ];
  const done = checks.filter((c) => c.done).length;

  const notifications: Notification[] = [];
  const nextReview = nextStockReviewDate(pharmacy);
  if (!nextReview) {
    notifications.push({ id: 'stock-never', level: 'warning', message: 'Medicine stock has not been updated yet.', href: '/admin/inventory' });
  } else if (nextReview < now) {
    notifications.push({
      id: 'stock-stale',
      level: 'critical',
      message: `Stock information is overdue for review (last updated ${Math.floor((now.getTime() - pharmacy.inventoryLastUpdatedAt!.getTime()) / DAY)} days ago).`,
      href: '/admin/inventory',
    });
  } else if (nextReview.getTime() - now.getTime() < 2 * DAY) {
    notifications.push({ id: 'stock-soon', level: 'info', message: 'Stock review is due within 2 days.', href: '/admin/inventory' });
  }

  for (const l of licences) {
    if (l.expiryDate) {
      const days = Math.ceil((l.expiryDate.getTime() - now.getTime()) / DAY);
      if (days < 0) notifications.push({ id: `lic-exp-${l._id}`, level: 'critical', message: `Licence ${l.licenceNumber} expired ${-days} days ago.`, href: '/admin/licence' });
      else if (days <= 60) notifications.push({ id: `lic-soon-${l._id}`, level: 'warning', message: `Licence ${l.licenceNumber} expires in ${days} days.`, href: '/admin/licence' });
    }
    if (l.verificationStatus === 'pending_verification') {
      notifications.push({ id: `lic-pend-${l._id}`, level: 'info', message: `Licence ${l.licenceNumber} is awaiting verification by the owner.`, href: '/admin/licence' });
    }
  }
  for (const p of pharmacists) {
    if (p.registrationValidUntil) {
      const days = Math.ceil((p.registrationValidUntil.getTime() - now.getTime()) / DAY);
      if (days < 0) notifications.push({ id: `ph-exp-${p._id}`, level: 'critical', message: `Registration of ${p.fullName} has expired.`, href: '/admin/pharmacist' });
      else if (days <= 60) notifications.push({ id: `ph-soon-${p._id}`, level: 'warning', message: `Registration of ${p.fullName} expires in ${days} days.`, href: '/admin/pharmacist' });
    }
    if (p.verificationStatus === 'pending_verification') {
      notifications.push({ id: `ph-pend-${p._id}`, level: 'info', message: `${p.fullName}'s details are awaiting verification by the owner.`, href: '/admin/pharmacist' });
    }
  }
  if (!pharmacy.website?.publicUrl) {
    notifications.push({ id: 'url', level: 'warning', message: 'Public website URL is not configured; the QR code cannot be finalised.', href: '/admin/settings' });
  }

  return {
    pharmacy: { name: pharmacy.name, category: pharmacy.category, updatedAt: pharmacy.updatedAt, isDemo: pharmacy.isDemo },
    completion: {
      percent: Math.round((done / checks.length) * 100),
      done,
      total: checks.length,
      missing: checks.filter((c) => !c.done).map(({ label, href }) => ({ label, href })),
    },
    inventory: {
      total,
      published,
      inStock: byStatus.in_stock?.count ?? 0,
      limited: byStatus.limited?.count ?? 0,
      outOfStock: byStatus.out_of_stock?.count ?? 0,
      lastUpdatedAt: pharmacy.inventoryLastUpdatedAt ?? null,
      nextReviewAt: nextReview,
    },
    compliance: {
      ...compliance.summary,
      outstanding: compliance.items
        .filter((i) => i.status === 'incomplete' || i.status === 'needs_review' || i.status === 'review_due')
        .slice(0, 6)
        .map((i) => ({ id: i.id, title: i.title, status: i.status, actionPath: i.actionPath, requirementLevel: i.requirementLevel })),
    },
    recentActivity: recentActivity.map((a) => ({
      id: String(a._id),
      action: a.action,
      entity: a.entity,
      summary: a.summary,
      userName: a.userName,
      createdAt: a.createdAt,
    })),
    notifications,
  };
}
