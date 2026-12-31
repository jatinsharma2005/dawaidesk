import { AVAILABILITY_META, VERIFICATION_META } from '@/lib/utils';
import type { Availability, ComplianceItemDto, VerificationStatus } from '@/types/api';
import { Badge } from './badge';

export function AvailabilityBadge({ status }: { status: Availability }) {
  const meta = AVAILABILITY_META[status] ?? { label: status, tone: 'neutral' as const };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const meta = VERIFICATION_META[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function RequirementBadge({ level }: { level: ComplianceItemDto['requirementLevel'] }) {
  if (level === 'legally_required') return <Badge tone="ok">Legally required</Badge>;
  if (level === 'conditionally_required') return <Badge tone="neutral">Conditionally required</Badge>;
  if (level === 'recommended') return <Badge tone="neutral">Recommended</Badge>;
  return <Badge tone="warn">Pending legal verification</Badge>;
}

export function ComplianceStatusBadge({ status }: { status: ComplianceItemDto['status'] }) {
  if (status === 'complete') return <Badge tone="ok" dot>Complete</Badge>;
  if (status === 'incomplete') return <Badge tone="danger" dot>Missing info</Badge>;
  if (status === 'review_due') return <Badge tone="warn" dot>Review due</Badge>;
  if (status === 'needs_review') return <Badge tone="warn" dot>Needs review</Badge>;
  if (status === 'not_applicable') return <Badge tone="neutral">Not applicable</Badge>;
  return <Badge tone="neutral">Disabled</Badge>;
}
