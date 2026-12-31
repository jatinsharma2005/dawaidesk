import * as React from 'react';
import { cn } from '@/lib/utils';

export function Alert({
  tone = 'neutral',
  title,
  children,
  className,
}: {
  tone?: 'neutral' | 'ok' | 'warn' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'rounded border px-4 py-3 text-sm leading-relaxed',
        tone === 'neutral' && 'border-line bg-subtle text-ink-secondary',
        tone === 'ok' && 'border-status-ok-border bg-status-ok-bg text-status-ok',
        tone === 'warn' && 'border-status-warn-border bg-status-warn-bg text-status-warn',
        tone === 'danger' && 'border-status-danger-border bg-status-danger-bg text-status-danger',
        className,
      )}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      <div className={title ? 'mt-1' : undefined}>{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded border border-dashed border-line-strong bg-surface px-6 py-10 text-center', className)}>
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
